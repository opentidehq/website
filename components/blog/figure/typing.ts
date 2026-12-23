/** How long a person at a keyboard takes for each character: uneven, and slower to start a word. */
function pause(text: string, i: number) {
  const uneven = 24 + ((i * 7919 + text.charCodeAt(i) * 31) % 44);
  return text[i - 1] === ' ' ? uneven + 45 : uneven;
}

/** The time it takes to type the text, in milliseconds. */
export function typingTime(text: string) {
  let ms = 0;
  for (let i = 0; i < text.length; i++) ms += pause(text, i);
  return ms;
}

/** How many of its characters are there after that time. */
export function typed(text: string, ms: number) {
  if (ms === Infinity) return text.length;
  let n = 0;
  for (let left = ms; n < text.length; n++) {
    left -= pause(text, n);
    if (left < 0) break;
  }
  return n;
}
