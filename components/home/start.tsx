import Link from 'next/link';
import { CopyButton } from '@/components/site/copy-button';
import { agentPrompt } from '@/lib/home/prompt';

export function Start() {
  return (
    <section className="sec start" id="start">
      <div className="wrap">
        <h2>Give your agent the job.</h2>
        <div className="start-g">
          <div className="prompt">
            <pre>{agentPrompt.split(/(`[^`]+`)/).map((part, at) => (at % 2 ? <b key={at}>{part}</b> : part))}</pre>
            <CopyButton className="btn sun" text={agentPrompt} said="Prompt copied. Paste it to your coding agent.">
              Copy the prompt
            </CopyButton>
          </div>
          <div className="or">
            <h3>Or do it yourself</h3>
            <p>
              From an empty folder to a rule that is ready for staging. You need Python 3.11 or later, and no platform account until the
              last step.
            </p>
            <span className="shell">
              pip install opentide
              <CopyButton text="pip install opentide" said="Install command copied.">
                Copy
              </CopyButton>
            </span>
            <Link className="btn ghost" href="/docs/usage/quickstart/">
              Open the quickstart
            </Link>
            <p>
              Working in an editor? <a href="#editors">Get the VS Code extension</a>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
