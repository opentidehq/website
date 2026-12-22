import { Live } from './live';

export function Query() {
  return (
    <Live part="xray" className="sec xray" id="query">
      <div className="xr" data-xray>
        <div className="xr-stage" role="img" aria-label="A query as layers: text, tokens, a syntax tree, names and columns">
          <div className="xr-cam"></div>
        </div>
        <div className="wrap">
          <div className="xr-side">
            <h2>
              One query,
              <br />
              taken apart
            </h2>
            <div className="xr-ex" data-xr-ex role="group" aria-label="The query"></div>
            <div className="xr-dots" role="group" aria-label="Steps"></div>
            <ol className="xr-steps"></ol>
            <div className="xr-flip">
              <button type="button" className="btn sun" data-xr-flip>
                Show it fixed
              </button>
              <button type="button" className="btn ghost" data-xr-play>
                Pause
              </button>
            </div>
          </div>
          <div className="xr-card" data-off></div>
        </div>
      </div>
    </Live>
  );
}
