/**
 * The integrations the landing's integration fan shows: one `configurations` key each, with what
 * `opentide deploy` creates there and three lines of a real block. `integrations.test.ts` checks
 * every key and field against the platform specs synced into `content/`.
 */
export type Integration = {
  key: string;
  name: string;
  /** What `opentide deploy` creates there, in the platform specs' words. */
  deploys: string;
  src: string;
  kind: 'color' | 'mono' | 'raster';
  /**
   * Three lines of the block, indented under its key. Real fields of each `platform::<key>::1.0`
   * spec, taken from the specifications' platform fixtures.
   */
  block: [string, string, string];
  /**
   * Where the block's fields are defined when the specifications have no
   * `platform::<key>::1.0` spec yet: a section of opentide's synced docs (under `content/docs`)
   * whose example block names the schema. Read only while the spec is missing: once the spec is
   * synced it is the contract, and this is unused (the test notes it) until removed.
   */
  contract?: { page: string; section: string };
};

export const INTEGRATIONS: Integration[] = [
  {
    key: 'sentinel',
    name: 'Microsoft Sentinel',
    deploys: 'KQL analytics rule',
    src: '/icons/platforms/sentinel.svg',
    kind: 'color',
    block: [
      'query: SecurityEvent | where EventID == 4688',
      'scheduling: { frequency: PT1H, lookback: PT2H }',
      'alert: { title: Suspicious process creation }',
    ],
  },
  {
    key: 'microsoft_defender',
    name: 'Microsoft Defender',
    deploys: 'KQL custom detection',
    src: '/icons/platforms/defender.svg',
    kind: 'color',
    block: [
      'query: DeviceProcessEvents | where FileName =~ "cmd.exe"',
      'schedule: { frequency: 1H, lookback: 4H }',
      'alert: { severity: High, techniques: [T1059.001] }',
    ],
  },
  {
    key: 'splunk',
    name: 'Splunk Enterprise Security',
    deploys: 'SPL saved search',
    src: '/icons/platforms/splunk.svg',
    kind: 'mono',
    block: [
      'query: index=main sourcetype=WinEventLog EventCode=4688',
      'scheduling: { schedule: { frequency: 1h } }',
      'trigger: { condition: number of events }',
    ],
  },
  {
    key: 'sentinel_one',
    name: 'SentinelOne',
    deploys: 'S1QL STAR rule',
    src: '/icons/platforms/sentinelone.svg',
    kind: 'color',
    block: ['condition:', '  type: Single Event', '  single_event: { query: TgtProcName Contains "cmd.exe" }'],
  },
  {
    key: 'carbon_black_cloud',
    name: 'Carbon Black Cloud',
    deploys: 'Lucene watchlist IOC',
    src: '/icons/platforms/carbon-black.png',
    kind: 'raster',
    block: ['query: process_name:cmd.exe', 'watchlist: opentide', 'report: Suspicious command processor'],
  },
  {
    key: 'crowdstrike',
    name: 'CrowdStrike Falcon',
    deploys: 'correlation rule',
    src: '/icons/platforms/crowdstrike.png',
    kind: 'raster',
    block: [
      'query: event_simpleName=ProcessRollup2 FileName=cmd.exe',
      'details: { outcome: detection, tactic: Execution }',
      'schedule: { frequency: 1h, lookback: 2h }',
    ],
  },
  {
    key: 'harfanglab',
    name: 'HarfangLab',
    deploys: 'Sigma or YARA rule',
    src: '/icons/platforms/harfanglab.png',
    kind: 'raster',
    block: ['action: "Alert & Block"', 'yara:', "  signature: 'rule mz { condition: uint16(0) == 0x5A4D }'"],
  },
  {
    key: 'elastic',
    name: 'Elastic Security',
    deploys: 'KQL, EQL or ES|QL rule',
    src: '/icons/platforms/elastic.svg',
    kind: 'color',
    block: ['type: query', 'language: kuery', `query: 'event.category : "process"'`],
  },
  {
    key: 'sysdig',
    name: 'Sysdig Secure + Falco',
    deploys: 'Falco rule',
    src: '/icons/platforms/falco.svg',
    kind: 'color',
    block: ['condition: evt.type = execve and proc.name = nc', 'priority: WARNING', 'tags: [network]'],
  },
  {
    key: 'bitdefender',
    name: 'Bitdefender GravityZone',
    deploys: 'custom detection or YARA rule',
    src: '/icons/platforms/bitdefender.svg',
    kind: 'color',
    block: ['detection:', '  target: process', '  criteria: [{ field: Process.Name, is: mshta.exe }]'],
  },
  {
    key: 'graylog',
    name: 'Graylog',
    deploys: 'event definition',
    src: '/icons/platforms/graylog.svg',
    kind: 'color',
    block: [
      'query: EventID:1 AND image_lc:/.*\\\\mshta\\.exe/',
      'schedule: { every: 5m, window: 15m }',
      'aggregation: { group_by: source, condition: count() >= 3 }',
    ],
  },
  {
    key: 'exabeam',
    name: 'Exabeam New-Scale SIEM',
    deploys: 'correlation rule',
    src: '/icons/platforms/exabeam.png',
    kind: 'raster',
    block: ['outcome: case', 'sequences:', '  - query: activity_type:"app-login" AND outcome:"fail"'],
  },
  {
    key: 'google_secops',
    name: 'Google Security Operations',
    deploys: 'YARA-L detection rule',
    src: '/icons/platforms/google-secops.svg',
    kind: 'mono',
    block: ['run_frequency: LIVE', `events: '$e.metadata.event_type = "PROCESS_LAUNCH"'`, "condition: '$e'"],
  },
  {
    key: 'datadog',
    name: 'Datadog Cloud SIEM',
    deploys: 'detection rule',
    src: '/icons/platforms/datadog.svg',
    kind: 'color',
    block: [
      'queries: [{ name: failed, query: "source:okta @evt.outcome:FAILURE" }]',
      'detection: { method: threshold, window: 5m }',
      'cases: [{ condition: failed > 10, severity: high }]',
    ],
    // opentide 1.2 deploys `platform::datadog::1.0`; its spec is not in the specifications yet,
    // and until it is opentide's platform page is the contract.
    contract: { page: 'usage/concepts/platforms.mdx', section: 'Datadog Cloud SIEM' },
  },
];
