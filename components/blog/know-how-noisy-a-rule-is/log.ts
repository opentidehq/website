import pairs from './attempts.json';
import { byAddress, unpack } from './replay';

export const ATTEMPTS = unpack(pairs);
/** The attempts of each address, over the whole log. */
export const TIMES = byAddress(ATTEMPTS);
