/** The keys at the left edge of a threat, an objective, a rule, or a part of one. */
const TIDE = /^(?:configurations|threat|objective|rule|metadata|detection_model):/m;

const textOf = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join(''));

function visit(node, fn) {
  fn(node);
  for (const child of node.children ?? []) visit(child, fn);
}

/** Rehype plugin: a `yaml` fence that holds an opentide object is highlighted as one, queries included. */
export function rehypeTideYaml() {
  return (tree) => {
    visit(tree, (node) => {
      const classes = node.tagName === 'code' ? node.properties?.className : undefined;
      if (!Array.isArray(classes)) return;
      const at = classes.findIndex((name) => name === 'language-yaml' || name === 'language-yml');
      if (at >= 0 && TIDE.test(textOf(node))) node.properties = { ...node.properties, className: classes.with(at, 'language-tide') };
    });
  };
}
