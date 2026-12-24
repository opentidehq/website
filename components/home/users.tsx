const outside = { target: '_blank', rel: 'noopener' };

/** Who runs opentide in production, by name: a logo needs its owner's permission first. */
const USERS = [
  { name: 'Inter IKEA Group', what: 'The worldwide IKEA franchisor', href: 'https://www.inter.ikea.com/' },
  { name: 'Monflo', what: 'Euro accounts and crypto', href: 'https://monflo.com/' },
  { name: 'Origin', what: 'Adaptive security', href: 'https://origin.security/' },
];

export function Users() {
  return (
    <section className="users" id="in-production" aria-labelledby="in-production-title">
      <div className="wrap">
        <h2 id="in-production-title">In production at</h2>
        <ul>
          <li>
            <a href="https://commission.europa.eu/" {...outside}>
              European Commission
            </a>
            <p>
              Sponsors opentide, and has run it in its security operations centre since 2022.{' '}
              <a href="https://interoperable-europe.ec.europa.eu/collection/ec-ospo/news/taming-flood" {...outside}>
                Read the Commission&apos;s own account
              </a>
              .
            </p>
          </li>
          {USERS.map(({ name, what, href }) => (
            <li key={name}>
              <a href={href} {...outside}>
                {name}
              </a>
              <p>{what}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
