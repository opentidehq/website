import { Live } from './live';

export function Platforms() {
  return (
    <Live part="platforms" className="sec plats" id="platforms">
      <div className="wrap">
        <div className="head">
          <h2>One rule file. Every platform you run.</h2>
          <p className="lead">
            Each platform gets a block of its own, with its own fields and its own query language. Point at any line to see what it does.
          </p>
        </div>
      </div>
      <div className="wall" data-wall role="group" aria-label="Platforms"></div>
      <div className="wrap">
        <div className="plat" data-plat></div>
        <div className="wall-go">
          <button type="button" data-wall-go="-1" aria-label="Previous platform">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
          <button type="button" data-wall-go="1" aria-label="Next platform">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M8 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
      </div>
    </Live>
  );
}
