import s from './post.module.css';

const CHECKS: [string, string][] = [
  ['The tests', 'Planted bugs. Every night, code that changed gets broken on purpose, one small change at a time.'],
  ['The fuzzers', 'Old bugs, put back. A fuzzer that cannot find a crash we already know about gets a better generator.'],
  ['The proofs', 'Planted bugs in proved code. If the proof still passes, the promise it proves is missing something.'],
  ['The query parsers', 'The vendors’ own parsers, where they publish one: Kusto’s, Elastic’s, Falco’s, YARA-X and others read the same queries.'],
  ['The connectors', 'Real servers. Elastic, Splunk and Graylog start in containers, and opentide deploys to them for real.'],
];

/** What checks each kind of check. */
export function Checks() {
  return (
    <ul className={`${s.fig} ${s.checks}`}>
      {CHECKS.map(([check, by]) => (
        <li key={check}>
          <b>{check}</b>
          <span>{by}</span>
        </li>
      ))}
    </ul>
  );
}
