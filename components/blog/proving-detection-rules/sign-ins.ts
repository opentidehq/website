/**
 * Console sign-ins to AWS without MFA: every kind of sign-in that the queries can tell apart, what the
 * contract asks for each, and what a version of the query does. The kinds are few, so checking them all
 * in the page settles each question for every sign-in there can be.
 */
export interface Query {
  /** Whether it asks if the sign-in worked. */
  outcome: 'any' | 'success';
  /** How it asks about MFA: of everyone, of IAM users, or of both kinds, without and with the brackets right. */
  mfa: 'all' | 'iam' | 'loose' | 'strict';
  /** Whom it leaves out: nobody, every ARN with "lab" in it, or the scanner. */
  leave: 'nobody' | 'lab' | 'scanner';
  /** The column that says who it was. */
  show: 'name' | 'arn';
}

/** The agent's three tries. */
export const TRIES: readonly [Query, Query, Query] = [
  { outcome: 'any', mfa: 'all', leave: 'lab', show: 'name' },
  { outcome: 'success', mfa: 'loose', leave: 'scanner', show: 'arn' },
  { outcome: 'success', mfa: 'strict', leave: 'scanner', show: 'arn' },
];

export interface Who {
  name: string;
  note: string;
  type: 'Root' | 'IAMUser' | 'AssumedRole';
  arn: string;
  /** Empty where CloudTrail records none. */
  userName: string;
}

const ACCOUNT = '111122223333';
export const WHO: readonly Who[] = [
  { name: 'The root user', note: 'has no user name in the log', type: 'Root', arn: `arn:aws:iam::${ACCOUNT}:root`, userName: '' },
  { name: 'maya', note: 'an IAM user, like any other', type: 'IAMUser', arn: `arn:aws:iam::${ACCOUNT}:user/maya`, userName: 'maya' },
  { name: 'collab-admin', note: 'an IAM user with “lab” in the name', type: 'IAMUser', arn: `arn:aws:iam::${ACCOUNT}:user/collab-admin`, userName: 'collab-admin' },
  { name: 'lab-scanner', note: 'the one known exception', type: 'IAMUser', arn: `arn:aws:iam::${ACCOUNT}:user/lab-scanner`, userName: 'lab-scanner' },
  { name: 'Company login', note: 'MFA is checked elsewhere', type: 'AssumedRole', arn: `arn:aws:sts::${ACCOUNT}:assumed-role/Developer/maya`, userName: '' },
];

export interface SignIn {
  who: Who;
  success: boolean;
  mfa: boolean;
}

export const HOW: readonly { name: string; success: boolean; mfa: boolean }[] = [
  { name: 'Signed in without MFA', success: true, mfa: false },
  { name: 'Signed in with MFA', success: true, mfa: true },
  { name: 'Failed without MFA', success: false, mfa: false },
  { name: 'Failed with MFA', success: false, mfa: true },
];

/** The contract. */
export function owed({ who, success, mfa }: SignIn): boolean {
  return success && !mfa && who.type !== 'AssumedRole' && who.name !== 'lab-scanner';
}

export function alertsOn(query: Query, { who, success, mfa }: SignIn): boolean {
  if (query.outcome === 'success' && !success) return false;
  if (query.leave === 'lab' && who.arn.toLowerCase().includes('lab')) return false;
  if (query.leave === 'scanner' && who.arn.endsWith(':user/lab-scanner')) return false;
  if (query.mfa === 'all') return !mfa;
  if (query.mfa === 'iam') return who.type === 'IAMUser' && !mfa;
  // `and` binds before `or`, so this one asks a root user nothing about MFA.
  if (query.mfa === 'loose') return who.type === 'Root' || (who.type === 'IAMUser' && !mfa);
  return who.type !== 'AssumedRole' && !mfa;
}

/** Whether the alert says who it was. */
export const names = (query: Query, { who }: SignIn) => (query.show === 'name' ? who.userName : who.arn) !== '';

export type Outcome = 'caught' | 'nameless' | 'missed' | 'false' | 'silent';

export function outcome(query: Query, event: SignIn): Outcome {
  if (!alertsOn(query, event)) return owed(event) ? 'missed' : 'silent';
  if (!owed(event)) return 'false';
  return names(query, event) ? 'caught' : 'nameless';
}

export const KINDS: readonly SignIn[] = WHO.flatMap((who) => HOW.map(({ success, mfa }) => ({ who, success, mfa })));

/** What the contract asks, and the kinds of sign-in that break it. */
export function obligations(query: Query): { asks: string; broken: SignIn[] }[] {
  const of = (o: Outcome) => KINDS.filter((k) => outcome(query, k) === o);
  const hidden = of('missed').filter((k) => alertsOn({ ...query, leave: 'nobody' }, k));
  return [
    { asks: 'Misses no sign-in without MFA', broken: of('missed').filter((k) => !hidden.includes(k)) },
    { asks: 'Alerts on nothing else', broken: of('false') },
    { asks: 'The exclusion hides only the scanner', broken: hidden },
    { asks: 'Every alert says who it was', broken: of('nameless') },
  ];
}

/** Why the query does what it does with one sign-in, for the person who reads the report. */
export function reason(query: Query, event: SignIn): string {
  const { who, success, mfa } = event;
  switch (outcome(query, event)) {
    case 'false':
      if (!success) return 'Nobody got in. The query never looks at whether the sign-in worked.';
      if (mfa) return 'In KQL, “and” binds before “or”. The query reads as: any root user, or an IAM user without MFA.';
      if (who.type === 'AssumedRole') return 'AWS can’t see MFA that was checked by the company’s own login, so it records No.';
      return 'This is the known exception, and the query doesn’t leave it out.';
    case 'missed':
      if (who.type === 'Root') return 'The query asks about IAM users only, and the root user isn’t one.';
      return 'The query leaves out every ARN with “lab” in it, and “collab” has it too.';
    case 'nameless':
      return 'AWS records no user name for the root user, and that is the only column the alert shows.';
    case 'caught':
      return query.show === 'name' ? 'The alert shows the user name.' : 'The alert shows the ARN, which every sign-in has.';
    case 'silent':
      if (!success) return 'Nobody got in.';
      if (who.type === 'AssumedRole') return 'The company’s own login is in charge of MFA here.';
      return who.name === 'lab-scanner' && !mfa ? 'This is the known exception.' : 'MFA was used.';
  }
}
