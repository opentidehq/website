import type { CSSProperties } from 'react';
import { OutIcon } from '@/components/site/icons';
import { REPOSITORIES } from '@/lib/home/repositories';
import { away } from '@/lib/motion/roller-physics';
import { Live } from './live';

const outside = { target: '_blank', rel: 'noopener' };

/**
 * The repositories behind the logo, on a drum that turns like the time picker of a phone.
 * `--d` is how many names away from the front a name is; the style sheet turns that into its place on the drum,
 * so the drum stands there, with working links, before the script has loaded.
 */
export function Repositories() {
  return (
    <Live part="roller" className="sec repos" id="repositories">
      <div className="wrap">
        <div className="head">
          <h2>All of it is open source.</h2>
          <p className="lead">
            opentide is under the European Union Public Licence, EUPL 1.2. Each part has a repository of its own: roll to the one you need,
            and open it.
          </p>
        </div>
        <div className="roller">
          {/* eslint-disable-next-line @next/next/no-img-element -- an SVG in a static export gains nothing from next/image */}
          <img className="ro-logo" src="/brand/svg/logo-normal.svg" alt="opentide" width={424} height={144} />
          <ul data-drum aria-label="Repositories">
            {REPOSITORIES.map(({ name, repository, what }, at) => (
              <li key={repository} style={{ '--d': away(at, 0, REPOSITORIES.length) } as CSSProperties}>
                <a href={`https://github.com/opentidehq/${repository}`} title={what} draggable={false} {...outside}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
          <div className="ro-say">
            {REPOSITORIES.map(({ repository, licence, what }, at) => (
              <a
                key={repository}
                href={`https://github.com/opentidehq/${repository}`}
                aria-hidden="true"
                tabIndex={-1}
                data-say
                data-on={at ? undefined : ''}
                {...outside}
              >
                <span>
                  {what}
                  <b>
                    <span>opentidehq/{repository}</span>
                    <span>{licence}</span>
                  </b>
                </span>
                <OutIcon />
              </a>
            ))}
          </div>
        </div>
      </div>
    </Live>
  );
}
