import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEMO_FILES, RULE_PATH } from '../landing/demo-registry.ts';
import { compileRule, dedent, frequencyToCron, shortDuration, toIsoDuration } from './compile.ts';

const platforms = {
  sentinel: DEMO_FILES['.opentide/configurations/platforms/sentinel.toml'],
  splunk: DEMO_FILES['.opentide/configurations/platforms/splunk.toml'],
};

test('durations: shorthand becomes ISO 8601, ISO 8601 passes through', () => {
  assert.equal(toIsoDuration('30m'), 'PT30M');
  assert.equal(toIsoDuration('1d2h'), 'P1DT2H');
  assert.equal(toIsoDuration('PT1H'), 'PT1H');
  assert.equal(toIsoDuration('soon'), null);
  assert.equal(shortDuration('PT2H'), '2h');
});

test('frequencies become a stable cron', () => {
  assert.equal(frequencyToCron('15m', 'a'), frequencyToCron('15m', 'a'));
  assert.match(frequencyToCron('15m', 'seed')!, /^\d+-59\/15 \* \* \* \*$/);
  assert.match(frequencyToCron('1h', 'seed')!, /^\d+ \* \* \* \*$/);
  assert.equal(frequencyToCron('soon', 'seed'), null);
});

test('dedent strips a block scalar indent', () => {
  assert.equal(dedent('    a\n      b\n'), 'a\n  b');
});

test('the demo rule compiles for Sentinel and Splunk staging tenants', () => {
  const compiled = compileRule(DEMO_FILES[RULE_PATH], platforms);
  assert.equal(compiled.error, undefined);
  assert.equal(compiled.status, 'STAGING');
  const [sentinel, splunk] = compiled.targets;

  assert.equal(sentinel.key, 'sentinel');
  assert.equal(sentinel.strategy, 'PREVIEW');
  assert.deepEqual(sentinel.tenants, ['SOC Staging']);
  // The staging guardrail modifier quiets the alert and prefixes its title.
  assert.deepEqual(sentinel.modifiers, ['Staging guardrail']);
  assert.equal(sentinel.severity, 'Informational');
  assert.equal(sentinel.title, '[STAGING] LSASS memory access on {{DeviceName}}');
  const arm = JSON.parse(sentinel.artefact.text);
  assert.equal(arm.properties.queryFrequency, 'PT1H');
  assert.equal(arm.properties.queryPeriod, 'PT2H');
  assert.ok(arm.properties.query.startsWith('DeviceProcessEvents\n| where'));

  assert.equal(splunk.key, 'splunk');
  assert.deepEqual(splunk.tenants, ['ES Staging']);
  assert.match(splunk.artefact.text, /^\[LSASS memory access\]/);
  assert.match(splunk.artefact.text, /dispatch\.latest_time = -5m@m/);
  assert.match(splunk.artefact.text, /action\.notable\.param\.security_domain = endpoint/);
  assert.match(splunk.artefact.text, /alert\.severity = 5/);
});

test('PRODUCTION reaches the release tenant without the staging modifier', () => {
  const text = DEMO_FILES[RULE_PATH].replaceAll('status: STAGING', 'status: PRODUCTION');
  const [sentinel] = compileRule(text, platforms).targets;
  assert.equal(sentinel.strategy, 'RELEASE');
  assert.deepEqual(sentinel.tenants, ['SOC Production']);
  assert.deepEqual(sentinel.modifiers, []);
  assert.equal(sentinel.severity, 'High');
});

test('objects other than rules do not deploy', () => {
  const compiled = compileRule(DEMO_FILES['objects/objectives/credential-access-via-lsass.yaml'], platforms);
  assert.match(compiled.error ?? '', /Only rules deploy/);
});

test('broken YAML reports instead of throwing', () => {
  assert.match(compileRule('name: [', platforms).error ?? '', /does not parse/);
});

test('simulated hits take their columns from the query', async () => {
  const { resultColumns, simulateHits } = await import('./simulate.ts');
  assert.deepEqual(resultColumns('T\n| project Timestamp, DeviceName'), ['Timestamp', 'DeviceName']);
  assert.deepEqual(
    resultColumns('`sysmon`\n| stats count, min(_time) as firstTime by host, user\n| `macro(firstTime)`'),
    ['host', 'user', 'count', 'firstTime'],
  );
  const a = simulateHits('T | project DeviceName', 'seed', 3, 0);
  assert.deepEqual(a, simulateHits('T | project DeviceName', 'seed', 3, 0));
  assert.equal(a.rows.length, 3);
});

const SENTINEL_TOML = (modifiers: string) => `[platform]
enabled = true
name = "Sentinel"
[[tenants]]
name = "Staging"
strategies = ["PREVIEW"]
${modifiers}`;

const stagingRule = () => DEMO_FILES[RULE_PATH];

test('typed modifiers: set, prefix and suffix edit the Sentinel block; a marker is plain text', () => {
  const toml = SENTINEL_TOML(`
[[modifiers]]
name = "Typed"
[modifiers.conditions]
status = ["STAGING"]
[modifiers.set]
alert.severity = "Low"
[modifiers.prefix]
alert.title = "[T] "
[modifiers.suffix]
alert.title = " (test)"
`);
  const [sentinel] = compileRule(stagingRule(), { sentinel: toml }).targets;
  assert.deepEqual(sentinel.modifiers, ['Typed']);
  assert.equal(sentinel.severity, 'Low');
  assert.equal(sentinel.title, '[T] LSASS memory access on {{DeviceName}} (test)');

  const literal = SENTINEL_TOML(`
[[modifiers]]
[modifiers.conditions]
default = true
[modifiers.set]
alert.title = "prefix::x"
`);
  assert.equal(compileRule(stagingRule(), { sentinel: literal }).targets[0].title, 'prefix::x');
});

test('typed modifiers: fill keeps a value the block has, unset removes it, a guard that misses applies nothing', () => {
  const rule = stagingRule().replace('suppression: false', 'suppression: 4h');
  const toml = SENTINEL_TOML(`
[[modifiers]]
name = "Fill"
[modifiers.conditions]
default = true
[modifiers.fill]
alert.severity = "Low"
alert.title = "unused"
[modifiers.unset]
alert.suppression = true

[[modifiers]]
name = "Production only"
[modifiers.conditions]
status = ["PRODUCTION"]
[modifiers.set]
alert.severity = "Informational"
`);
  const before = JSON.parse(compileRule(rule, { sentinel: SENTINEL_TOML('') }).targets[0].artefact.text);
  assert.equal(before.properties.suppressionEnabled, true);

  const [sentinel] = compileRule(rule, { sentinel: toml }).targets;
  assert.deepEqual(sentinel.modifiers, ['Fill']);
  assert.equal(sentinel.severity, 'High');
  assert.equal(sentinel.title, 'LSASS memory access on {{DeviceName}}');
  assert.equal(JSON.parse(sentinel.artefact.text).properties.suppressionEnabled, false);
});

test('typed modifiers: Splunk `advanced` keys land in the stanza, fill only where it has none', () => {
  const toml = `[platform]
enabled = true
name = "Splunk"
[[tenants]]
name = "ES"
strategies = ["PREVIEW"]
[[modifiers]]
name = "Defaults"
[modifiers.conditions]
default = true
[modifiers.fill]
advanced."dispatch.latest_time" = "-9m@m"
advanced."request.ui_dispatch_app" = "App"
[[modifiers]]
name = "Staging"
[modifiers.conditions]
status = ["STAGING"]
[modifiers.set]
trigger.severity = 2
advanced."alert.track" = "1"
[modifiers.prefix]
advanced."action.notable.param.rule_title" = "[S] "
[modifiers.unset]
advanced."request.ui_dispatch_app" = true
`;
  const splunk = compileRule(stagingRule(), { splunk: toml }).targets.find((t) => t.key === 'splunk')!;
  assert.deepEqual(splunk.modifiers, ['Defaults', 'Staging']);
  assert.match(splunk.artefact.text, /dispatch\.latest_time = -9m@m/);
  assert.match(splunk.artefact.text, /alert\.severity = 2/);
  assert.match(splunk.artefact.text, /alert\.track = 1/);
  assert.match(splunk.artefact.text, /action\.notable\.param\.rule_title = \[S\] /);
  assert.doesNotMatch(splunk.artefact.text, /request\.ui_dispatch_app/);
});
