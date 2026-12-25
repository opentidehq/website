import { Live } from './live';

/** A rule's settings, and what someone in the console changes each one to. */
const CONSOLE = [
  ['enabled', 'true', 'false'],
  ['severity', 'High', 'Low'],
  ['frequency', '1h', '24h'],
  ['lookback', '2h', '30m'],
  ['threshold', '0', '50'],
];

export function Outcomes() {
  return (
    <Live part="outcomes" className="sec out" id="outcomes">
      <div className="wrap">
        <div className="head">
          <h2>See where you stand.</h2>
          <p className="lead">Every rule says what it is for, so your repository can answer these by itself. Sample data, real commands.</p>
        </div>
        <div className="bento">
          <article className="card cov">
            <div className="card-t">
              <h3>Where are we blind?</h3>
              <p>
                Every ATT&amp;CK technique, one column per tactic. Each falling point is an attacker step, simulated here. A rule for
                its technique reaches out and catches it. With no rule, it falls through.
              </p>
            </div>
            <p className="tally" data-tally aria-hidden="true">
              <span>
                <b>0</b>caught
              </span>
              <span>
                <b>0</b>not seen
              </span>
            </p>
            <div className="matrix" data-matrix></div>
            <div className="key3">
              <span>A rule runs</span>
              <span>Threat written, nothing catches it</span>
              <span>Nothing yet</span>
            </div>
            <p className="read" data-matrix-read></p>
            <code className="cmdline">opentide info coverage</code>
          </article>
          <article className="card noise">
            <div className="card-t">
              <h3>Will it page us all night?</h3>
              <p>A backtest replays the rule over the past 30 days. Each point is one alert. Drag your budget.</p>
            </div>
            <p className="tally" aria-hidden="true">
              <span>
                <b data-days>0</b>of 30 days over
              </span>
            </p>
            <div className="bars" data-bars></div>
            <div className="flip" role="group" aria-label="Rule version">
              <button type="button" aria-pressed="true" data-ver="0">
                As written
              </button>
              <button type="button" aria-pressed="false" data-ver="1">
                With one exclusion
              </button>
            </div>
            <p className="read" data-bars-read></p>
            <code className="cmdline">opentide backtest</code>
          </article>
          <article className="card drift">
            <div className="card-t">
              <h3>Who changed that in the console?</h3>
              <p>
                Drift holds every tenant against the repository, field by field. Click a value to change it, as someone in the console
                would.
              </p>
            </div>
            <div className="twin" data-drift>
              <p className="twin-h" aria-hidden="true">
                <span></span>
                <span>Repository</span>
                <span></span>
                <span>SOC Production</span>
              </p>
              {CONSOLE.map(([field, value, other]) => (
                <div className="twin-r" data-other={other} key={field}>
                  <span className="k">{field}</span>
                  <b>{value}</b>
                  <svg aria-hidden="true" />
                  <button type="button" aria-pressed="false" aria-label={`Change ${field} on SOC Production`}>
                    {value}
                  </button>
                </div>
              ))}
            </div>
            <p className="read" data-drift-read aria-live="polite"></p>
            <code className="cmdline">opentide drift</code>
          </article>
          <article className="card reach">
            <div className="card-t">
              <h3>How far can the agent go?</h3>
              <p>Twelve MCP tools, sorted by what they can touch. The outer ring is yours.</p>
            </div>
            <div className="rings" data-rings></div>
          </article>
          <article className="card chain">
            <div className="card-t">
              <h3>What does this step lead to?</h3>
              <p>
                Threats name the steps they follow, so the repository knows the whole path. Put a rule on a step and see who still gets
                through.
              </p>
            </div>
            <p className="tally" aria-hidden="true">
              <span>
                <b data-chain-n>9</b>of 9 steps still open
              </span>
            </p>
            <div className="path-g" data-chain></div>
            <p className="read" data-chain-read aria-live="polite"></p>
            <code className="cmdline mcp">get_chaining</code>
          </article>
          <article className="card age">
            <div className="card-t">
              <h3>Which rules has nobody read lately?</h3>
              <p>Every rule carries the date of its last review. Drag the line to your own limit.</p>
            </div>
            <p className="tally" aria-hidden="true">
              <span>
                <b data-age-n>0</b>due for a review
              </span>
            </p>
            <div className="ages" data-age></div>
            <p className="read" data-age-read></p>
            <code className="cmdline" data-age-cmd></code>
          </article>
          <article className="card foe">
            <div className="card-t">
              <h3>Are we ready for this attacker?</h3>
              <p>
                A group is in the news. Each arc is a technique ATT&amp;CK lists for it, from the way in to the damage. Yellow has a rule.
              </p>
            </div>
            <div className="foe-t2">
              <p className="tally" aria-hidden="true">
                <span>
                  <b data-foe-n>0</b>
                  <span data-foe-of></span>
                </span>
                <span>
                  <b data-foe-in>0</b>got through
                </span>
              </p>
              <div className="flip" role="group" aria-label="Attacker" data-foe-pick></div>
            </div>
            <div className="foe-g" data-foe></div>
            <p className="foe-ax" aria-hidden="true">
              <span>The way in</span>
              <span>The damage</span>
              <span>The way in</span>
            </p>
            <p className="read" data-foe-read aria-live="polite"></p>
            <code className="cmdline mcp">search</code>
          </article>
          <article className="card logs">
            <div className="card-t">
              <h3>What do we lose without this log?</h3>
              <p>
                opentide reads the tables each query uses, and checks them against the sources you say you collect. So it also knows the
                ones nothing uses.
              </p>
            </div>
            <div className="hang" data-logs></div>
            <p className="read" data-logs-read aria-live="polite"></p>
            <code className="cmdline">opentide lint</code>
          </article>
        </div>
      </div>
    </Live>
  );
}
