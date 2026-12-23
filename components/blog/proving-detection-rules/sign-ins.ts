/**
 * Console sign-ins to AWS without MFA: every kind of sign-in that the queries can tell apart, what the
 * contract asks for each, and what three versions of the query do. The kinds are few, so checking them
 * all in the page settles each question for every sign-in there can be.
 */
export type Try = 0 | 1 | 2;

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

export function alertsOn(version: Try, { who, success, mfa }: SignIn): boolean {
  if (version === 0) return !mfa && !who.arn.toLowerCase().includes('lab');
  if (!success || who.arn.endsWith(':user/lab-scanner')) return false;
  // `and` binds before `or`, so the second version asks a root user nothing about MFA.
  if (version === 1) return who.type === 'Root' || (who.type === 'IAMUser' && !mfa);
  return who.type !== 'AssumedRole' && !mfa;
}

/** Whether the alert says who it was: the first version shows the user name, the others the ARN. */
export const names = (version: Try, { who }: SignIn) => (version === 0 ? who.userName : who.arn) !== '';

export type Outcome = 'caught' | 'nameless' | 'missed' | 'false' | 'silent';

export function outcome(version: Try, event: SignIn): Outcome {
  if (!alertsOn(version, event)) return owed(event) ? 'missed' : 'silent';
  if (!owed(event)) return 'false';
  return names(version, event) ? 'caught' : 'nameless';
}

export const KINDS: readonly SignIn[] = WHO.flatMap((who) => HOW.map(({ success, mfa }) => ({ who, success, mfa })));

/** What the contract asks, and the kinds of sign-in that break it. */
export function obligations(version: Try): { asks: string; broken: SignIn[] }[] {
  const of = (o: Outcome) => KINDS.filter((k) => outcome(version, k) === o);
  const hidden = of('missed').filter((k) => k.who.arn.includes('lab'));
  return [
    { asks: 'Misses no sign-in without MFA', broken: of('missed').filter((k) => !hidden.includes(k)) },
    { asks: 'Alerts on nothing else', broken: of('false') },
    { asks: 'The exclusion hides only the scanner', broken: hidden },
    { asks: 'Every alert says who it was', broken: of('nameless') },
  ];
}
