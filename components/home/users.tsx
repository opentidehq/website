import type { ReactNode } from 'react';

const outside = { target: '_blank', rel: 'noopener' };

type User = { name: string; what: ReactNode; href: string; logo: string; width: number; height: number };

/** Who runs opentide in production. The logos are the organisations' own, unchanged. */
const USERS: readonly User[] = [
  {
    name: 'European Commission',
    what: (
      <>
        Sponsors opentide, and has run it in its security operations centre since 2022.{' '}
        <a href="https://interoperable-europe.ec.europa.eu/collection/ec-ospo/news/taming-flood" {...outside}>
          Read its own account
        </a>
        .
      </>
    ),
    href: 'https://commission.europa.eu/',
    logo: 'european-commission',
    width: 356,
    height: 88,
  },
  {
    name: 'Inter IKEA Group',
    what: 'The worldwide IKEA franchisor.',
    href: 'https://www.inter.ikea.com/',
    logo: 'ikea',
    width: 172,
    height: 70,
  },
  { name: 'Monflo', what: 'Euro accounts and crypto.', href: 'https://monflo.com/', logo: 'monflo', width: 243, height: 48 },
  { name: 'Origin', what: 'Adaptive security.', href: 'https://origin.security/', logo: 'origin', width: 229, height: 42 },
];

export function Users() {
  return (
    <section className="sec users" id="in-production">
      <div className="wrap">
        <div className="head">
          <h2>Already in production.</h2>
          <p className="lead">These teams run opentide today.</p>
        </div>
        <ul>
          {USERS.map(({ name, what, href, logo, width, height }) => (
            <li className="card" key={name}>
              {/* The logo is decoration: the name is written under it, inside the same link. */}
              <a href={href} {...outside}>
                <span className="u-logo">
                  {/* eslint-disable-next-line @next/next/no-img-element -- an SVG in a static export gains nothing from next/image */}
                  <img src={`/icons/users/${logo}.svg`} alt="" width={width} height={height} loading="lazy" />
                </span>
                <h3>{name}</h3>
              </a>
              <p>{what}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
