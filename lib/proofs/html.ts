import { escapeHtml as esc } from '../site/tint.ts';
import { itemBody, kindOf, sentence, sourceUrl } from './code.ts';
import { crateUrl, hasPage, moduleData, moduleName, moduleUrl, schemasUrl } from './data.ts';
import type { Assumption, Crate, Index, Item, ModulePage, Proof, Schema } from './types.ts';

/* The proofs' pages as HTML, written once in the build. lib/motion/proofs.js brings them to life. */

export const number = (value: number) => value.toLocaleString('en-US');
export const many = (count: number, one: string, more: string) => `${number(count)} ${count === 1 ? one : more}`;
export const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');

/** A crate's description, unless it only says its title again. */
export const aboutOf = ({ about, title }: Crate) => (about.replace(/\.$/, '') === title ? '' : about);
export const share = ({ proved, assumed, bare }: Crate) => {
  const all = proved + assumed + bare;
  const of = (count: number) => (all ? (count / all) * 100 : 0);
  return { all, proved: of(proved), assumed: of(assumed) };
};
const percent = (value: number) => (value > 0 && value < 1 ? '&lt;1%' : `${Math.floor(value)}%`);
const modulesOf = (index: Index, crate: number) => index.modules.filter((module) => module.crate === crate);
const cratesIn = (index: Index, group: number, modules = false) =>
  index.crates.map((_, crate) => crate).filter((crate) => index.crates[crate].group === group && (modules ? modulesOf(index, crate).length > 0 : hasPage(index, crate)));
const eachGroup = (index: Index, modules: boolean, html: (name: string, crates: number[], group: number) => string) =>
  index.groups
    .map((name, group) => {
      const crates = cratesIn(index, group, modules);
      return crates.length || group === index.schemaGroup ? html(name, crates, group) : '';
    })
    .join('');

// ---- the overview ----

const NONE = 'no proof yet';
/** Where a schema is shown: its crate's page, or its place among the schemas. */
const schemaUrl = (index: Index, { id, crate }: Schema) => (crate < 0 ? `${schemasUrl}#${id}` : crateUrl(index.crates[crate].id));
const blockId = (index: Index, { id, crate }: Schema) => (crate < 0 ? `schema-${id}` : index.crates[crate].id);

/** A square for each module, in the layers the code has. A schema without a proof has an empty one. */
export const strata = (index: Index) => {
  const block = (href: string, id: string, name: string, uses: number[], length: number, rows = 5) =>
    `<a href="${href}" data-crate="${id}" data-uses="${uses.map((used) => index.crates[used].id).join(' ')}"${length ? '' : ' data-none'}><span class="sq" style="--p:${Math.max(rows, Math.ceil(length / 28))};--d:${Math.max(rows, Math.ceil(length / 72))}">${'<i></i>'.repeat(length || 1)}</span>${name}${length ? '' : `<small>${NONE}</small>`}</a>`;
  const ofCrate = (crate: number, rows?: number) => {
    const { id, uses } = index.crates[crate];
    return block(crateUrl(id), id, id, uses, modulesOf(index, crate).length, rows);
  };
  // Few schemas have many modules: their row is only as high as it needs to be.
  const most = Math.min(5, Math.max(1, ...index.schemas.map(({ modules }) => modules.length)));
  const ofSchema = (schema: Schema) =>
    schema.crate < 0 ? block(schemaUrl(index, schema), blockId(index, schema), schema.id, [], schema.modules.length, most) : ofCrate(schema.crate, most);
  return eachGroup(index, true, (name, crates, group) => {
    const own = group === index.schemaGroup;
    return `<div class="row"><h3>${own ? `<a href="${schemasUrl}">${esc(name)}</a>` : esc(name)}</h3><div class="set">${(own ? index.schemas.map(ofSchema) : crates.map((crate) => ofCrate(crate))).join('')}</div></div>`;
  });
};
export const strataSays = (index: Index) => ({
  ...Object.fromEntries(
    index.crates.map((crate) => [
      crate.id,
      `<b>${esc(crate.title)}</b>${esc(aboutOf(crate))} <a href="${crateUrl(crate.id)}">${many(crate.proved, 'proved contract', 'proved contracts')}</a>`,
    ]),
  ),
  ...Object.fromEntries(
    index.schemas
      .filter(({ crate }) => crate < 0)
      .map((schema) => [
        blockId(index, schema),
        `<b>${esc(schema.title)}</b>Field names for ${esc(schema.languages.join(', '))}. <a href="${schemaUrl(index, schema)}">${schema.proved ? many(schema.proved, 'proved contract', 'proved contracts') : 'No proof yet'}</a>`,
      ]),
  ),
});
export const firstCrate = (index: Index) => index.crates[index.groups.flatMap((_, group) => cratesIn(index, group, true))[0]].id;

const bar = ({ proved, assumed }: { proved: number; assumed: number }) =>
  `<span class="bar3" aria-hidden="true"><i style="width:${proved.toFixed(2)}%"></i><i style="width:${assumed.toFixed(2)}%"></i></span><span>${percent(proved)}</span>`;
export const shares = (index: Index) =>
  index.crates
    .filter((crate, at) => crate.proved + crate.bare > 1 && hasPage(index, at))
    .sort((a, b) => share(b).proved - share(a).proved)
    .map((crate) => `<a href="${crateUrl(crate.id)}"><span>${esc(crate.title)}</span>${bar(share(crate))}</a>`)
    .join('');

// ---- the list, and a crate ----

const says = ({ says, rest }: Proof) => `<p>${says}${rest && `<span hidden> ${rest}</span> <button type="button" class="more" data-more>Read all of it</button>`}</p>`;
const CHIPS = 6;
function entry(index: Index, proof: Proof): string {
  const chip = (at: number) => {
    const own = index.modules[at];
    return `<a href="${moduleUrl(index, own)}">${proof.crates.length > 1 ? `${index.crates[own.crate].id} ` : ''}${esc(moduleName(own))}</a>`;
  };
  const { modules, crates } = proof;
  const links = modules.length
    ? modules.slice(0, CHIPS).map(chip).join('') +
      (modules.length > CHIPS
        ? `<span hidden>${modules.slice(CHIPS).map(chip).join('')}</span><button type="button" class="more" data-more>${modules.length - CHIPS} more</button>`
        : '')
    : crates.map((crate) => `<a href="${crateUrl(index.crates[crate].id)}">${index.crates[crate].id}</a>`).join('');
  return `<li>${says(proof)}<p class="to">${links}</p></li>`;
}

export const proofList = (index: Index) =>
  index.crates
    .map((crate, at) => {
      const proofs = index.proofs.filter(({ crates }) => crates[0] === at);
      if (!proofs.length) return '';
      const about = aboutOf(crate);
      return `<section class="group" data-find="${esc(`${crate.id} ${crate.title} ${crate.about}`.toLowerCase())}"><h2>${esc(crate.title)}</h2>${about && `<p>${esc(about)}</p>`}<ul class="plist">${proofs.map((proof) => entry(index, proof)).join('')}</ul></section>`;
    })
    .join('');

const assumed = ({ what, why, links }: Assumption) =>
  `<div><div><dt>We assume</dt><dd>${what}${links.length ? `<p class="to">${links.map(([name, href]) => `<a href="${esc(href)}">${esc(name)}</a>`).join('')}</p>` : ''}</dd></div><div class="why"><dt>Why</dt><dd>${why}</dd></div></div>`;

export function crateBody(index: Index, at: number): string {
  const crate = index.crates[at];
  const { all, ...parts } = share(crate);
  const proofs = index.proofs.filter(({ crates }) => crates.includes(at));
  const modules = modulesOf(index, at);
  const assumptions = index.assumptions.filter(({ on }) => on.includes(at));
  const count = `<div class="bars also"><div class="b"><span>${number(crate.proved)} of ${many(all, 'function', 'functions')} proved</span>${bar(parts)}</div></div>`;
  return [
    all ? count : '',
    proofs.length ? `<h2 id="proved">What is proved</h2><ul class="plist">${proofs.map((proof) => entry(index, proof)).join('')}</ul>` : '',
    modules.length
      ? `<h2 id="contracts">Read the contracts</h2><div class="mods">${modules
          .map(
            (module) =>
              `<a href="${moduleUrl(index, module)}"><code>${esc(moduleName(module))}</code><span>${module.about}</span><i>${number(module.proved + module.theorems + module.assumed)}</i></a>`,
          )
          .join('')}</div>`
      : '',
    assumptions.length ? `<h2 id="assumes">What it assumes</h2><div class="tg"><dl>${assumptions.map(assumed).join('')}</dl></div>` : '',
    crate.docs ? `<h2 id="about">About this part</h2><div class="moddoc">${crate.docs}</div>` : '',
  ].join('');
}

// ---- the field schemas ----

export const schemasSay = ({ schemas }: Index) => {
  const proved = schemas.filter((schema) => schema.proved).length;
  return `${number(proved)} of ${number(schemas.length)} schemas ${proved === 1 ? 'has' : 'have'} a proof.`;
};
export function schemaList(index: Index): string {
  const used = ({ languages }: Schema) => `Used by ${esc(languages.join(', '))}.`;
  const code = ({ file }: Schema) => `<a href="${esc(`https://github.com/opentidehq/opentide/blob/${index.sha}/${file}`)}" target="_blank" rel="noopener">code</a>`;
  const without = index.schemas.filter(({ proved }) => !proved);
  return [
    ...index.schemas
      .filter(({ proved }) => proved)
      .map((schema) => {
        const read = `Read its ${schema.crate < 0 ? '' : `<a href="${schemaUrl(index, schema)}">contracts</a> or its `}${code(schema)}.`;
        return `<section class="group" id="${esc(schema.id)}"><h2>${esc(schema.title)}</h2><p>${used(schema)} ${many(schema.proved, 'proved function', 'proved functions')}. ${read}</p><ul class="plist">${schema.proofs.map((at) => entry(index, index.proofs[at])).join('')}</ul></section>`;
      }),
    without.length
      ? `<section class="group"><h2>No proof yet</h2><p>Tests check these. Nothing is proved about them.</p><ul class="plist">${without
          .map((schema) => `<li id="${esc(schema.id)}"><p><b>${esc(schema.title)}</b><br>${used(schema)} Read its ${code(schema)}.</p></li>`)
          .join('')}</ul></section>`
      : '',
  ].join('');
}

// ---- the contracts ----

export const crateList = (index: Index) =>
  eachGroup(
    index,
    true,
    (name, crates) =>
      crates.length === 0 ? '' : `<section class="crates"><h2>${esc(name)}</h2>${crates
        .map((at) => {
          const crate = index.crates[at];
          return `<div class="crate"><a href="${crateUrl(crate.id)}#contracts"><b>${esc(crate.title)}</b><span>${esc(aboutOf(crate))}</span><i>${many(modulesOf(index, at).length, 'module', 'modules')}</i></a></div>`;
        })
        .join('')}</section>`,
  );

const LINES = 12;
/** What uses what in a module: its definitions and assumptions left, what is proved with them right. */
function graph({ g, f }: ModulePage): string {
  if (g.length < 3) return '';
  const uses = new Map<number, number>();
  for (const item of g.flat()) uses.set(item, (uses.get(item) ?? 0) + 1);
  const most = (items: Iterable<number>) =>
    [...new Set(items)].sort((a, b) => (uses.get(b) ?? 0) - (uses.get(a) ?? 0) || a - b).slice(0, LINES).sort((a, b) => a - b);
  const left = most(g.map(([from]) => from));
  const right = most(g.filter(([from]) => left.includes(from)).map(([, to]) => to).filter((item) => !left.includes(item)));
  const lines = g.filter(([from, to]) => left.includes(from) && right.includes(to));
  if (lines.length < 2) return '';
  const middle = (item: number) => {
    const from = lines.filter(([, to]) => to === item).map(([at]) => left.indexOf(at));
    return from.reduce((sum, at) => sum + at, 0) / from.length;
  };
  const from = left.filter((item) => lines.some(([at]) => at === item));
  const to = right.filter((item) => lines.some(([, at]) => at === item)).sort((a, b) => middle(a) - middle(b));
  const column = (items: number[]) =>
    `<div class="col">${items
      .map((at) => {
        const item = f[at];
        const about = sentence(item.d) || (item.t ? 'Assumed, not proved.' : '');
        return `<a href="#${esc(item.i)}" data-n="${at}"${item.t ? ' data-t' : ''} data-about="${esc(about)}">${esc(item.n)}</a>`;
      })
      .join('')}</div>`;
  return `<div class="graph" data-lines="${lines.map((line) => line.join('-')).join(' ')}"><div class="heads"><b>What it uses</b><b>What is proved</b></div><div class="cols"><svg aria-hidden="true"></svg>${column(from)}${column(to)}</div><p class="say"></p><p class="tools">${from.some((at) => f[at].t) ? '<span>Yellow outline: assumed</span>' : ''}<button type="button" class="pause" hidden>Pause</button></p></div>`;
}

const SECTIONS: [kind: Item['k'], title: string, about: string][] = [
  ['exec', 'Functions', 'What the code does, and what is proved of it.'],
  ['proof', 'Theorems', 'What follows from the contracts. A machine checked each one.'],
  ['spec', 'Definitions', 'What the words in the contracts mean.'],
];
const parts = (page: ModulePage) =>
  [
    ...SECTIONS.map(([kind, title, about]) => ({ title, about, items: page.f.filter(({ k }) => k === kind) })),
    { title: 'Types', about: 'The data the functions above work on.', items: page.t },
  ].filter(({ items }) => items.length);

export function moduleBody(index: Index, at: number, page: ModulePage): string {
  const own = index.modules[at];
  const crate = index.crates[own.crate].id;
  const proofs = index.proofs.filter(({ modules }) => modules.includes(at));
  // The first contracts are open, and written with the page. The others come when someone opens them.
  const first = parts(page)[0].items;
  const open = new Set(first.slice(0, first.length <= 8 ? 8 : 3).map(({ i }) => i));
  const row = (item: Item | ModulePage['t'][number]) => {
    const kind = 't' in item || ['exec', 'proof', 'spec'].includes(item.k) ? kindOf(item as Item) : item.k[0].toUpperCase() + item.k.slice(1);
    const isOpen = open.has(item.i);
    return `<details class="item" id="${esc(item.i)}"${isOpen ? ' open' : ''}><summary><code>${esc(item.n)}</code><span class="tag"${kind === 'Assumed' ? ' data-t' : ''}>${kind}</span>${item.d ? `<span class="one">${sentence(item.d)}</span>` : ''}</summary>${isOpen ? itemBody(item, index.sha, crate) : ''}</details>`;
  };
  const file = (page.f[0] ?? page.t[0]).p;
  return [
    proofs.length ? `<div class="says"><b>What this proves</b>${proofs.map(says).join('')}</div>` : '',
    `<div class="body">${graph(page)}<div class="moddoc">${page.d}</div>`,
    `<div class="items" data-module="${moduleData(index, own)}" data-crate="${crate}" data-sha="${index.sha}">`,
    ...parts(page).map(({ title, about, items }) => `<h2 id="${title.toLowerCase()}">${title}</h2><p>${about}</p>${items.map(row).join('')}`),
    '</div>',
    own.left
      ? `<p class="wait">Left out here: ${many(own.left, 'helper function, lemma or definition', 'helper functions, lemmas and definitions')} that this module uses along the way. <a href="${sourceUrl(index.sha, crate, { p: file, l: [1, 1] }).replace(/#.*/, '')}" target="_blank" rel="noopener">Read the whole module on GitHub</a></p>`
      : '',
    '</div>',
  ].join('');
}

const LISTED = 14;
export const moduleContents = (page: ModulePage) =>
  `<b>On this page</b>${parts(page)
    .filter(({ title }) => title !== 'Types')
    .map(
      ({ title, items }) =>
        `<h5>${title}</h5>${items
          .slice(0, LISTED)
          .map(({ i, n }) => `<a href="#${esc(i)}">${esc(n)}</a>`)
          .join('')}${items.length > LISTED ? `<a href="#${title.toLowerCase()}">${items.length - LISTED} more</a>` : ''}`,
    )
    .join('')}`;

/** The parts of opentide beside a page: their proofs, or with `module` the modules around one. */
export function sideNav(index: Index, { crate, module, schemas }: { crate?: number; module?: number; schemas?: boolean }): string {
  const link = (href: string, name: string, on: boolean, more = '', of = '') =>
    `<a href="${href}"${of && ` class="${of}"`}${on ? ' aria-current="page"' : ''}>${esc(name)}${more && `<span>${more}</span>`}</a>`;
  const proofs = (at: number) => index.proofs.filter(({ crates }) => crates.includes(at)).length;
  const around = (at: number) => {
    if (module === undefined || at !== crate) return '';
    const [top] = index.modules[module].path.split('::');
    return modulesOf(index, at)
      .filter(({ path }) => !path.includes('::') || path.split('::')[0] === top)
      .map((other) => link(moduleUrl(index, other), moduleName(other), other === index.modules[module], '', 'sub'))
      .join('');
  };
  const all = module === undefined ? `<div>${link('/proofs/list/', 'All proofs', crate === undefined && !schemas, String(index.proofs.length))}</div>` : '';
  return (
    all +
    eachGroup(
      index,
      module !== undefined,
      (name, crates, group) =>
        `<div><h4>${esc(name)}</h4>${group === index.schemaGroup && module === undefined ? link(schemasUrl, 'All field schemas', schemas === true, String(index.schemas.length)) : ''}${crates
          .map((at) => {
            const { id, title } = index.crates[at];
            return link(crateUrl(id), title, module === undefined && at === crate, module === undefined && proofs(at) ? String(proofs(at)) : '') + around(at);
          })
          .join('')}</div>`,
    )
  );
}

// ---- the assumptions ----

export const assumptionList = (index: Index) =>
  (['tools', 'std', ...index.crates.keys()] as const)
    .map((on) => {
      const found = index.assumptions.filter((assumption) => assumption.on.includes(on));
      if (!found.length) return '';
      const title = on === 'tools' ? 'The checker itself' : on === 'std' ? 'Rust’s standard library' : index.crates[on].title;
      const words = typeof on === 'number' ? `${index.crates[on].id} ${title}` : title;
      return `<details class="tg" data-find="${esc(words.toLowerCase())}"${on === 'tools' ? ' open' : ''}><summary>${esc(title)}<span>${number(found.length)}</span></summary><dl>${found.map(assumed).join('')}</dl></details>`;
    })
    .join('');
