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
              aria-label="Seven rows, each the same attack in four steps: it gets in, steals a login, spreads and takes the data. Time runs to the right, and every attack is over sooner than the one before. A rule written by hand is ready at the same moment each time: it stops the first two attacks and is too late for the rest. Then agents write the rules, the moment moves earlier in every row, and each attack is stopped after its second step."
            ></canvas>
          </div>
          <div className="rush-b" role="group" aria-label="Play a part of the animation">
            <button type="button" data-rush-m aria-pressed="true">
              <b>Attackers speed up</b>
              <span>The same attack is over sooner every time. A rule written by hand gets there after the end.</span>
            </button>
            <button type="button" data-rush-m aria-pressed="false">
              <b>Detection answers</b>
              <span>Agents write at that pace and opentide checks every rule as fast, so the rule can be there before the attack is over.</span>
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
