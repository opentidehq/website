import { scope } from './scope';

/* A drop-down of our own, in place of the browser's: a button that says what is picked, and a list under it.
   The button is the combobox and keeps the focus; the list is a popover, so nothing on the page cuts it off.
   `button.value` is what is picked, and a pick fires `change` on the button, as a select does. */
export function mountPicker(button) {
  const { signal, stop } = scope();
  const list = document.getElementById(button.getAttribute('aria-controls'));
  const on = (target, type, listener, options) => target.addEventListener(type, listener, { signal, ...options });
  const rows = () => [...list.children];
  let at = -1;
  let typed = '';
  let typedAt = 0;

  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  function go(to) {
    const all = rows();
    at = Math.max(0, Math.min(all.length - 1, to));
    all.forEach((row, i) => row.toggleAttribute('data-at', i === at));
    button.setAttribute('aria-activedescendant', all[at].id);
    const row = all[at];
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop - 6;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight + 6;
  }
  /* half a row shows at the end, which says the list goes on. It is under the button, or over it where there is more room; never past the sides of the window */
  function place() {
    const box = button.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const below = innerHeight - box.bottom - 20;
    const above = box.top - 20;
    const up = below < 200 && above > below;
    list.style.maxHeight = `${Math.min(342, up ? above : below)}px`;
    list.style.left = `${Math.max(12, Math.min(box.left - 14, width - list.offsetWidth - 12))}px`;
    list.style.top = `${scrollY + (up ? box.top - list.offsetHeight - 8 : box.bottom + 8)}px`;
  }
  function open() {
    if (isOpen() || !list.children.length) return;
    button.focus({ preventScroll: true });
    list.showPopover();
    button.setAttribute('aria-expanded', 'true');
    place();
    go(rows().findIndex((row) => row.getAttribute('aria-selected') === 'true'));
  }
  function close() {
    if (!isOpen()) return;
    list.hidePopover();
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-activedescendant');
    typed = '';
  }
  function pick(row) {
    close();
    if (!row || row.dataset.value === button.value) return;
    button.value = row.dataset.value;
    button.dispatchEvent(new Event('change', { bubbles: true }));
  }
  /* typing 1.4 goes to 1.4 */
  function seek(key, now) {
    typed = now - typedAt > 900 ? key : typed + key;
    typedAt = now;
    const found = rows().findIndex((row) => row.dataset.find.startsWith(typed.toLowerCase()));
    if (found >= 0) go(found);
  }

  on(button, 'click', () => (isOpen() ? close() : open()));
  on(button, 'blur', close);
  on(button, 'keydown', (event) => {
    const { key } = event;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const letter = key.length === 1 && key !== ' ' && key !== '/';
    if (!isOpen()) {
      if (!letter && !['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) return;
      event.preventDefault();
      open();
      if (letter && isOpen()) seek(key, event.timeStamp);
      return;
    }
    if (key === 'Tab') return pick(rows()[at]);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + 7, PageUp: at - 7, Home: 0, End: Infinity }[key];
    if (to !== undefined) go(to);
    else if (key === 'Enter' || key === ' ') pick(rows()[at]);
    else if (key === 'Escape') close();
    else if (letter) seek(key, event.timeStamp);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  // The button keeps the focus while the list is used.
  on(list, 'mousedown', (event) => event.preventDefault());
  on(list, 'pointermove', (event) => {
    const row = event.target.closest('[role="option"]');
    if (row && event.pointerType !== 'touch' && rows()[at] !== row) go(rows().indexOf(row));
  });
  on(list, 'click', (event) => {
    const row = event.target.closest('[role="option"]');
    if (row) pick(row);
  });
  on(document, 'pointerdown', ({ target }) => {
    if (!button.contains(target) && !list.contains(target)) close();
  });
  on(window, 'resize', close);
  on(window, 'scroll', () => isOpen() && button.getBoundingClientRect().bottom < 80 && close(), { passive: true });
  signal.addEventListener('abort', close);

  return {
    /** Fills the list: `{ value, text, html, find }` for each row, where `html` is what the row shows.
        `none` is what the button says while no row is picked. */
    fill(options, value, none = '') {
      close();
      const picked = options.find((option) => option.value === value) ?? { value: '', text: none };
      button.value = picked.value;
      button.firstElementChild.textContent = picked.text;
      list.innerHTML = '';
      options.forEach(({ value: mine, html, find }, i) => {
        const row = document.createElement('li');
        row.id = `${list.id}-${i}`;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(mine === picked.value));
        row.dataset.value = mine;
        row.dataset.find = find.toLowerCase();
        row.innerHTML = html;
        list.append(row);
      });
    },
    stop,
  };
}
