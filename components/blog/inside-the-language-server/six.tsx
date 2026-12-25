'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { usePlay } from './play';
import styles from './post.module.css';

/** One real rule file. `bad` is what opentide 1.5.2 underlines in it. */
const BLOCKS = [
  { platform: 'sentinel', language: 'KQL', field: 'query: |', code: ['DeviceProcessEvents', '| where FileName =~ "powershell.exe"', '| where ProcessCommandLne has "-enc"'], bad: 'ProcessCommandLne', fix: 'ProcessCommandLine' },
  { platform: 'splunk', language: 'SPL', field: 'query: |', code: ['index=windows CommandLine="*-enc*"', '| stats count by host', '| wehre count > 5'], bad: 'wehre', fix: 'where' },
  { platform: 'elastic', language: 'ES|QL', field: 'query: |', code: ['FROM logs-endpoint.*', '| STATS hits = COUNT(*) BY host.name', '| KEP hits'], bad: 'KEP', fix: 'KEEP' },
  { platform: 'crowdstrike', language: 'CQL', field: 'query: |', code: ['#event_simpleName=ProcessRollup2', '| CommandLine=/-enc/i', '| gropBy([ComputerName])'], bad: 'gropBy', fix: 'groupBy' },
  { platform: 'google_secops', language: 'YARA-L', field: 'events: |', code: ['$e.metadata.event_type =', '  "PROCESS_LAUNCH"', '$e.target.process.comand_line = /-enc/'], bad: 'comand_line', fix: 'command_line' },
  { platform: 'sysdig', language: 'Falco', field: 'condition: |', code: ['evt.type = execve', 'and proc.nme = pwsh', 'and proc.cmdline contains "-enc"'], bad: 'proc.nme', fix: 'proc.name' },
];
const EACH = 1.5;
const ENDS = BLOCKS.map((_, i) => 0.6 + EACH * (i + 1));

/** Six platforms in one rule file, each checked in its own language. */
export function SixLanguages() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  const found = Math.min(BLOCKS.length, Math.max(0, Math.floor((play.at - 0.6) / EACH + 0.35)));
  return (
    <div className={styles.code} ref={root}>
      <div className={styles.head}>
        <p className={styles.big}>{found}</p>
        <p className={styles.verdict}>{found === 1 ? 'language' : 'languages'} checked in one YAML file</p>
      </div>
      <p className={styles.file}>
        <i>name</i>: Encoded PowerShell
        <br />
        <i>configurations</i>:
      </p>
      <ul className={styles.blocks}>
        {BLOCKS.map(({ platform, language, field, code, bad, fix }, i) => {
          const on = i < found || undefined;
          return (
            <li key={platform} data-on={on}>
              <p>{language}</p>
              <pre>
                <span>
                  <i>{platform}</i>:
                </span>
                <span>
                  {'  '}
                  <i>{field.split(':')[0]}</i>: |
                </span>
                {code.map((line) => {
                  const [before, after] = line.split(bad);
                  return (
                    <span key={line}>
                      {'    '}
                      {before}
                      {after !== undefined && <u data-on={on}>{bad}</u>}
                      {after}
                    </span>
                  );
                })}
              </pre>
              <p data-on={on}>
                Fix: <b>{fix}</b>
              </p>
            </li>
          );
        })}
      </ul>
      <Controls player={play} />
    </div>
  );
}
