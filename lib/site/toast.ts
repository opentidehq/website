const EVENT = 'opentide:toast';

/** A short line at the foot of the window: something was copied, or could not be. */
export const toast = (text: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: text }));

export function onToast(show: (text: string) => void): () => void {
  const listener = (event: Event) => show((event as CustomEvent<string>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export async function copyText(text: string, said = 'Copied.'): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(said);
  } catch {
    toast('Copying is blocked here. Select the text instead.');
  }
}
