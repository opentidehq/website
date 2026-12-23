import { Live } from './live';

export function WhyNow() {
  return (
    <Live part="race" className="sec now" id="why-now">
      <div className="wrap">
        <div className="head">
          <h2>
            <span>Attackers keep getting faster.</span> <span>Detection has to keep up.</span>
          </h2>
          <p className="lead">
            Adversaries have AI too. They automate, change tools and move on sooner every time. Nobody can answer that by writing every rule
            by hand. Agents can move that fast, as long as something checks their work at the same speed. That is why opentide exists.
          </p>
        </div>
        <div className="rush" data-rush>
          <div className="rush-c">
            <canvas
              role="img"
              aria-label="Red columns, the attackers, rise from left to right. They come closer together and climb faster and faster. Then yellow, the detections, rises through them from the left and catches up."
            ></canvas>
            <p className="rl red" data-l-foe aria-hidden="true">
              Attackers
            </p>
            <p className="rl sun" data-l-sun aria-hidden="true">
              Detections
            </p>
          </div>
          <div className="rush-b" role="group" aria-label="Play a part of the animation">
            <button type="button" data-rush-m aria-pressed="true">
              <b>Attackers speed up</b>
              <span>Every step comes sooner than the last one.</span>
            </button>
            <button type="button" data-rush-m aria-pressed="false">
              <b>Detection answers</b>
              <span>Agents write at that pace, and opentide checks every rule as fast as they write it.</span>
            </button>
          </div>
        </div>
        <div className="laws">
          <div>
            <h3>Faster</h3>
            <p>Your agent turns a report into a threat, an objective, a rule and a backtest in one sitting. Run several at once.</p>
          </div>
          <div>
            <h3>Better</h3>
            <p>
              Speed alone makes noise. Every rule passes the same schema, query, backtest and alert budget checks, and then your review.
            </p>
          </div>
          <div>
            <h3>More covered</h3>
            <p>Every rule says which threat it answers. You see the gap close one technique at a time, and agents see where to go next.</p>
          </div>
        </div>
      </div>
    </Live>
  );
}
