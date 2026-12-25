/** The same scatter on every visit: a number from 0 to 1 for each pair. */
export const part = (n: number, seed: number) => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export const ease = (k: number) => k * k * (3 - 2 * k);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const RED = '#ff6b5e';
