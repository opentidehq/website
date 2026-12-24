const outside = { target: '_blank', rel: 'noopener' };

type User = { name: string; what: string; href: string; logo: string; width: number; height: number };

/** Who runs opentide in production. The logos are the organisations' own, unchanged. */
const USERS: readonly User[] = [
  {
    name: 'Inter IKEA Group',
    what: 'The worldwide IKEA franchisor',
    href: 'https://www.inter.ikea.com/',
    logo: 'ikea',
    width: 118,
    height: 48,
  },
  { name: 'Monflo', what: 'Euro accounts and crypto', href: 'https://monflo.com/', logo: 'monflo', width: 177, height: 35 },
  { name: 'Origin', what: 'Adaptive security', href: 'https://origin.security/', logo: 'origin', width: 158, height: 29 },
];

/** The logo is decoration: the name is written under it, inside the same link. */
function Name({ name, href, logo, width, height }: Omit<User, 'what'>) {
  return (
    <a href={href} {...outside}>
      <span className="u-logo">
        {/* eslint-disable-next-line @next/next/no-img-element -- an SVG in a static export gains nothing from next/image */}
        <img src={`/icons/users/${logo}.svg`} alt="" width={width} height={height} />
      </span>
      <b>{name}</b>
    </a>
  );
}

export function Users() {
  return (
    <section className="users" id="in-production" aria-labelledby="in-production-title">
      <div className="wrap">
        <h2 id="in-production-title">In production at</h2>
        <ul>
          <li>
            <Name
              name="European Commission"
              href="https://commission.europa.eu/"
              logo="european-commission"
              width={291}
              height={72}
            />
            <p>
              Sponsors opentide, and has run it in its security operations centre since 2022.{' '}
              <a href="https://interoperable-europe.ec.europa.eu/collection/ec-ospo/news/taming-flood" {...outside}>
                Read the Commission&apos;s own account
              </a>
              .
            </p>
          </li>
          {USERS.map(({ what, ...user }) => (
            <li key={user.name}>
              <Name {...user} />
              <p>{what}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
