import Link from 'next/link';
import { Live } from './live';

const STAGES = ['Read', 'Write', 'Check', 'Merge', 'Deploy', 'Watch'];

const WAYS = [
  ['In the loop', 'A person approves every step. Work moves when they get to it.'],
  ['opentide today', 'Agents write, CI checks and the pipeline deploys. Only the merge waits for you.'],
  ['Above the loop', 'Where we are going. You set the limits, and only the exceptions come up to you.'],
];

/** Where people stand: in the loop, at the merge as opentide has it today, and above the loop. */
export function Loop() {
  return (
    <Live part="loop" className="sec loop" id="machine-speed">
      <div className="wrap">
        <div className="head">
          <h2>
            <span>Detection at machine speed.</span> <span>People above the loop.</span>
          </h2>
          <p className="lead">
            When a person has to approve every step, detection moves only as fast as that person can. We are building opentide so that you
            set the limits, and agents and checks carry each change from the report to a running rule.
          </p>
        </div>
        <div className="loop-g">
          <canvas
            role="img"
            aria-label="Detection changes flow from left to right through six steps: read, write, check, merge, deploy and watch. In the loop, a person stands between every two steps and changes pile up behind each of them. In opentide today, changes pile up only before the merge. Above the loop, nothing stops the flow, and the few exceptions rise to a person above it and come back down."
          ></canvas>
          <ol className="loop-s" aria-hidden="true">
            {STAGES.map((stage) => (
              <li key={stage}>{stage}</li>
            ))}
          </ol>
          <div className="rush-b loop-b" role="group" aria-label="Where people stand">
            {WAYS.map(([name, text], at) => (
              <button type="button" data-loop-m aria-pressed={at === 0} key={name}>
                <b>{name}</b>
                <span>{text}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="laws">
          <div>
            <h3>What runs without you</h3>
            <p>
              Schema, query and lint checks, a backtest against your alert budget and a deploy to staging, on every pull request. After
              the merge, the production deploy, which reads each rule back from the tenant. Add the nightly drift check, and it opens an issue when someone edits a rule in the
              console.
            </p>
          </div>
          <div>
            <h3>What waits for you</h3>
            <p>The merge. Someone on your team reads the change, with every check already answered, and production follows.</p>
          </div>
          <div>
            <h3>What we are building</h3>
            <p>
              Checks strong enough to settle more on their own. <Link href="/docs/specifications/rfcs/0040-query-contracts/">Query contracts</Link>{' '}
              prove what a rule catches, and <Link href="/docs/specifications/rfcs/0025-exclusions-on-every-platform/">exclusions</Link>{' '}
              expire by themselves. Neither has shipped yet.
            </p>
          </div>
        </div>
      </div>
    </Live>
  );
}
