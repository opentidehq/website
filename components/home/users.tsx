import { OutIcon } from '@/components/site/icons';

const outside = { target: '_blank', rel: 'noopener' };

/** Who runs opentide in production. The logos are the organisations' own, unchanged. */
const USERS = [
  {
    name: 'European Commission',
    what: 'Sponsor and user',
    href: 'https://commission.europa.eu/',
    logo: 'european-commission',
    width: 291,
    height: 72,
  },
  { name: 'Inter IKEA Group', what: 'Worldwide IKEA franchisor', href: 'https://www.inter.ikea.com/', logo: 'ikea', width: 160, height: 65 },
  { name: 'Monflo', what: 'Euro accounts and crypto', href: 'https://monflo.com/', logo: 'monflo', width: 213, height: 42 },
  { name: 'Origin', what: 'Adaptive security', href: 'https://origin.security/', logo: 'origin', width: 207, height: 38 },
];

export function Users() {
  return (
    <section className="sec users" id="in-production">
      <div className="wrap">
        <div className="users-t">
          <h2>Already in production.</h2>
          <p className="lead">
            The European Commission sponsors opentide, and has run it in its security operations centre since 2022. Inter IKEA Group, Monflo
            and Origin run it too.
          </p>
          <a className="btn ghost" href="https://interoperable-europe.ec.europa.eu/collection/ec-ospo/news/taming-flood" {...outside}>
            Read the Commission&apos;s story
          </a>
        </div>
        <ul>
          {USERS.map(({ name, what, href, logo, width, height }) => (
            <li key={name}>
              {/* The logo is decoration: the name is written under it, inside the same link. */}
              <a href={href} {...outside}>
                <span className="u-logo">
                  {/* eslint-disable-next-line @next/next/no-img-element -- an SVG in a static export gains nothing from next/image */}
                  <img src={`/icons/users/${logo}.svg`} alt="" width={width} height={height} loading="lazy" />
                </span>
                <span className="u-name">
                  <b>{name}</b>
                  <span>{what}</span>
                </span>
                <OutIcon />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
