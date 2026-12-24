/**
 * Makes the children of `element` what `html` says and touches only what differs. A layer that is replaced as a whole
 * is painted anew, which shows as a blink on a phone.
 */
export function patch(element, html) {
  const next = element.cloneNode(false);
  next.innerHTML = html;
  follow(element, next);
}

function follow(old, next) {
  const [before, after] = [[...old.childNodes], [...next.childNodes]];
  after.forEach((node, i) => {
    const had = before[i];
    if (!had) old.append(node);
    else if (had.isEqualNode(node)) return;
    else if (had.nodeName !== node.nodeName) had.replaceWith(node);
    else if (had.nodeType === Node.TEXT_NODE) had.data = node.data;
    else {
      for (const { name } of [...had.attributes]) if (!node.hasAttribute(name)) had.removeAttribute(name);
      for (const { name, value } of node.attributes) if (had.getAttribute(name) !== value) had.setAttribute(name, value);
      follow(had, node);
    }
  });
  before.slice(after.length).forEach((node) => node.remove());
}
