import { CopyButton } from '@/components/site/copy-button';
import { CopyIcon } from '@/components/site/icons';
import { agentPrompt } from '@/lib/home/prompt';
import { Live } from './live';

export function Hero() {
  return (
    <Live part="hero" className="hero" id="top" data-hero>
      <a className="onward" href="#in-production" aria-label="Go to the next part">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M12 4v15M6 13l6 6 6-6" />
        </svg>
      </a>
      <canvas className="water" aria-hidden="true" />
      <div className="labs" aria-hidden="true" />
      <div className="wrap">
        <div className="glass" data-bank="0">
          <h1>
            <span>
              <em className="sun-t">Catch</em> the <em className="foe-t">threats</em>
            </span>{' '}
            <span>in a sea of events.</span>
          </h1>
          <p className="hero-p">
            <b>Agentic detection engineering at machine speed, open source.</b> Your coding agent writes and checks the rules. You approve
            the merge, and your pipeline deploys them.
          </p>
          <div className="cta">
            <CopyButton className="btn sun" text={agentPrompt} said="Prompt copied. Paste it to your coding agent.">
              <CopyIcon />
              Copy the agent prompt
            </CopyButton>
            <CopyButton
              className="btn inst"
              text="pip install opentide"
              said="Install command copied."
              aria-label="Copy the command pip install opentide"
            >
              <code>
                <i>$</i> pip install opentide
              </code>
              <CopyIcon />
            </CopyButton>
          </div>
        </div>
      </div>
    </Live>
  );
}
