import { Live } from './live';

export function Session() {
  return (
    <Live part="agent" className="sec sess" id="session">
      <div className="wrap sess-g">
        <div className="sess-t">
          <h2>From an advisory to a tested rule.</h2>
          <p className="lead">A coding agent and the opentide command line, start to finish.</p>
          <ol className="ag-rail" aria-label="Jump to a part of the session"></ol>
          <p className="fine">Recorded with opentide 1.4.1. The pull request at the end is staged.</p>
        </div>
        <div className="agent" data-agent role="region" aria-label="A coding agent working with the opentide CLI">
          <div className="ag-head">
            <b>coding agent</b>
            <span>~/detections (feat/stolen-ci-key)</span>
            <button type="button" data-play aria-label="Pause the session">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path className="q" d="M3 2h3.5v12H3zM9.500 2H13v12H9.500z" />
                <path className="p" d="M4 2l10 6-10 6z" />
              </svg>
            </button>
          </div>
          <div className="ag-body" tabIndex={0}></div>
          <div className="ag-dock"></div>
          <p className="ag-foot">
            <span>edits allowed, deploys ask first</span>
            <span>opentide 1.4.1</span>
          </p>
        </div>
      </div>
    </Live>
  );
}
