import { Live } from './live';

export function DataModel() {
  return (
    <Live part="model" className="sec model" id="model">
      <div className="wrap">
        <div className="head">
          <h2>Start from the threat.</h2>
          <p className="lead">
            Your logs are a river, and an attack is ink in it. Follow the ink: every file in opentide answers the one before it, until
            something stops it.
          </p>
        </div>
      </div>
      <div className="river" data-river>
        <picture className="still">
          <source media="(max-width: 700px)" srcSet="/home/river-phone-0.webp" />
          <img src="/home/river-wide-0.webp" alt="" loading="lazy" decoding="async" />
        </picture>
        <canvas className="water" aria-hidden="true"></canvas>
        <canvas className="lines" aria-hidden="true"></canvas>
        <div className="tags7" aria-hidden="true"></div>
      </div>
      <div className="wrap">
        <div className="stops" data-stops role="group" aria-label="From threat to alert"></div>
        <div className="trail-f">
          <p data-m-text aria-live="polite"></p>
          <button type="button" className="btn" data-trace-go>
            Trace the alert back
          </button>
        </div>
        <div className="trail" data-trail></div>
        <p className="trail-o">
          <button type="button" className="btn ghost" data-open-files aria-expanded="false">
            Open the whole files
          </button>
          <span>
            Five real files, checked by <code>opentide validate</code>. The attack is{' '}
            <a href="https://osv.dev/vulnerability/MAL-2026-11969" target="_blank" rel="noopener">
              the npm worm of August 2026
            </a>
            .
          </span>
        </p>
        <div className="laws">
          <div>
            <h3>Links are ids, and ids are checked</h3>
            <p>
              Point a rule at an objective that does not exist and <code>opentide validate</code> fails before you commit.
            </p>
          </div>
          <div>
            <h3>Words come from closed lists</h3>
            <p>
              Severity, surface and ATT&amp;CK ids have to exist. Write <code>T1003.099</code> and it answers{' '}
              <q>{'did you mean "T1003.001"?'}</q>
            </p>
          </div>
          <div>
            <h3>Every file says how to read it</h3>
            <p>
              <code>schema: rule::1.1</code> names the published specification behind it. <code>opentide migrate</code> brings older files
              forward.
            </p>
          </div>
        </div>
      </div>
    </Live>
  );
}
