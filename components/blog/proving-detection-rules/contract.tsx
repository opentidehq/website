'use client';

import { Explain, type Meaning } from './explain';
import styles from './figures.module.css';

/** The contract of the running example. Pointing at a part shows, on two accounts' sign-ins, what it says. */
const CODE = `rule:
  contract:
    spec:
      «failed:failed(e): e is Authentication
        && e.event.outcome == "failure"»
      «signed:signed_in(e): e is Authentication
        && e.event.outcome == "success"»
      burst: «window:window(failed)»«within:.within(10m)»
        «count:.filter(|w| w.count() >= 20)»
      guessed: «sequence:sequence(burst, signed_in)»
        «by:.by(user.name)»«gap:.gap(30m)»
    ensures:
      - «exact:exact(guessed)»`;

const MEANINGS: Record<string, Meaning> = {
  failed: {
    title: 'What a failed sign-in is',
    text: 'An event e is “failed” when it is a sign-in whose outcome is a failure. The names are the same for every platform, so one contract covers all the queries of a rule.',
  },
  signed: { title: 'What a successful sign-in is', text: 'The same kind of event, with the other outcome.' },
  window: { title: 'A group of failures', text: 'Any group of failed sign-ins. The next two parts say which groups matter.' },
  within: {
    title: 'All inside ten minutes',
    text: 'From the first failure of the group to the last is ten minutes at most. The ten minutes can start at any moment, not only at 10:00 or 10:10.',
  },
  count: { title: 'At least 20 of them', text: 'w is the group. Nineteen failures are not a burst, and opentide shows that near miss to the person who reviews the contract.' },
  sequence: { title: 'A burst, then a sign-in', text: 'The two happen in this order. A sign-in before the burst does not count.' },
  by: { title: 'All for one account', text: 'Every event has the same user name. The failures of alice never add up with those of chen.' },
  gap: { title: 'Within 30 minutes', text: 'The sign-in comes 30 minutes after the last failure at the latest.' },
  exact: {
    title: 'What has to be true of the alerts',
    text: 'exact asks for two things. Every time this happens there is an alert, and every alert is one of these. So no attack is missed, and nothing else raises an alert.',
  },
};

const CHEN = Array.from({ length: 20 }, (_, i) => 22 + i * 1.55 + (i % 3) * 0.35);
const ALICE = [9, 31, 36, 58, 90];

function Picture({ id }: { id: string }) {
  const burst = ['failed', 'window', 'within', 'count', 'sequence', 'by', 'exact'].includes(id);
  return (
    <div className={styles.lanes} aria-hidden="true">
      <div data-dim={id === 'by' || undefined}>
        <span>alice</span>
        {ALICE.map((x) => (
          <i key={x} style={{ left: `${x}%` }} data-lit={id === 'failed' || undefined} />
        ))}
        <b style={{ left: '68%' }} data-lit={id === 'signed' || undefined} />
      </div>
      <div>
        <span>chen</span>
        {CHEN.map((x) => (
          <i key={x} style={{ left: `${x}%` }} data-lit={burst || undefined} />
        ))}
        <b style={{ left: '80%' }} data-lit={['signed', 'sequence', 'by', 'gap', 'exact'].includes(id) || undefined} />
        {['window', 'within', 'count'].includes(id) && (
          <em style={{ left: '20.5%', width: '33.5%' }}>{id === 'within' ? '10 minutes' : id === 'count' ? '20 failures' : 'a group'}</em>
        )}
        {id === 'sequence' && <em style={{ left: '20.5%', width: '61.5%' }}>first the burst, then the sign-in</em>}
        {id === 'gap' && <em style={{ left: '52.5%', width: '27.5%' }}>30 minutes</em>}
        {id === 'exact' && <strong style={{ left: '80%' }}>one alert</strong>}
      </div>
    </div>
  );
}

export const Contract = () => <Explain code={CODE} meanings={MEANINGS} first="within" label="A query contract" picture={(id) => <Picture id={id} />} />;
