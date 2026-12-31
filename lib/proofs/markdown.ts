import { siteUrl } from '../shared.ts';
import { contract, kindOf } from './code.ts';
import { crateUrl, hasPage, moduleName, moduleUrl, schemasUrl } from './data.ts';
import { aboutOf, many, number, plain, schemasSay, share } from './html.ts';
import type { Index, Item, ModulePage, Proof } from './types.ts';

/** The few tags the docs' HTML has, as Markdown. */
export function fromHtml(html: string): string {
  const inline = (text: string) =>
    plain(
      text
        .replace(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)')
        .replace(/<code>([\s\S]*?)<\/code>/g, '`$1`')
        .replace(/<(?:strong|b)>([\s\S]*?)<\/(?:strong|b)>/g, '**$1**')
        .replace(/<em>([\s\S]*?)<\/em>/g, '*$1*'),
    );
  const blocks: string[] = [];
  const kept = html.replace(/<pre>(?:<code>)?([\s\S]*?)(?:<\/code>)?<\/pre>/g, (_, code: string) => {
    blocks.push(`\n\n\`\`\`rust\n${plain(code).trim()}\n\`\`\`\n\n`);
    return `\uE000${blocks.length - 1}\uE001`;
  });
  return inline(
    kept
      .replace(/<tr>([\s\S]*?)<\/tr>/g, (_, row: string) => `\n| ${[...row.matchAll(/<t[hd]>([\s\S]*?)<\/t[hd]>/g)].map(([, cell]) => cell.trim()).join(' | ')} |`)
      .replace(/<\/thead>/g, '\n')
      .replace(/<h\d>([\s\S]*?)<\/h\d>/g, '\n\n**$1**\n\n')
      .replace(/<li>(?:<p>)?/g, '\n- ')
      .replace(/<\/?(?:p|ul|ol|table|blockquote)>/g, '\n\n'),
  )
    .replace(/\uE000(\d+)\uE001/g, (_, at: string) => blocks[Number(at)])
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const at = (url: string) => `${siteUrl}${url.replace(/\/$/, '')}.md`;
const page = (...blocks: string[]) => `${blocks.filter(Boolean).join('\n\n')}\n`;
const statement = (index: Index, { says, rest, modules }: Proof) =>
  `- ${fromHtml(`${says} ${rest}`).replace(/\s*\n\s*/g, ' ')}${modules.length ? ` Contracts: ${modules.map((module) => `[${moduleName(index.modules[module])}](${at(moduleUrl(index, index.modules[module]))})`).join(', ')}.` : ''}`;
const day = ({ date, sha }: Index) => `From opentide's nightly of ${date}, commit ${sha.slice(0, 8)}.`;

export const overviewMarkdown = (index: Index) => {
  const { counts } = index;
  return page(
    '# What opentide can promise',
    '> What is proved about opentide\'s code with Verus, from a plain sentence down to the contract.',
    `A test checks the cases someone thought of. A proof checks every case there is. ${number(counts.proved)} functions have a proved contract, ${counts.share} of every hundred in the parts that have proofs. ${day(index)}`,
    [
      `- [All proofs](${at('/proofs/list/')}): ${many(index.proofs.length, 'statement', 'statements')} of what holds`,
      `- [Contracts](${at('/proofs/contracts/')}): the functions, their contracts and docs`,
      `- [Assumptions](${at('/proofs/assumptions/')}): what the proofs start from and do not prove`,
      ...(index.schemas.length ? [`- [Field schemas](${at(schemasUrl)}): ${schemasSay(index)}`] : []),
    ].join('\n'),
    '## How much is proved',
    `| Part | Proved | Assumed | No contract |\n|------|-------:|--------:|------------:|\n${index.crates
      .filter((crate, i) => hasPage(index, i) && share(crate).all)
      .map(({ id, title, proved, assumed, bare }) => `| [${title.replaceAll('|', '\\|')}](${at(crateUrl(id))}) | ${number(proved)} | ${number(assumed)} | ${number(bare)} |`)
      .join('\n')}`,
  );
};

export const listMarkdown = (index: Index) =>
  page(
    '# Proofs',
    `> What holds, one statement for each part of the code that has a proof. ${day(index)}`,
    ...index.crates.flatMap((crate, i) => {
      const proofs = index.proofs.filter(({ crates }) => crates[0] === i);
      return proofs.length ? [`## ${crate.title}`, aboutOf(crate), proofs.map((proof) => statement(index, proof)).join('\n')] : [];
    }),
  );

export const contractsMarkdown = (index: Index) =>
  page(
    '# Contracts',
    `> The functions our proofs are about, with their documentation, contract and code: ${number(index.counts.shown)} of the ${number(index.counts.proved)} with a proved contract. ${day(index)}`,
    ...index.crates.flatMap((crate, i) => {
      const modules = index.modules.filter((module) => module.crate === i);
      return modules.length ? [`## ${crate.title}`, modules.map((module) => `- [${moduleName(module)}](${at(moduleUrl(index, module))}): ${fromHtml(module.about)}`).join('\n')] : [];
    }),
  );

export const schemasMarkdown = (index: Index) =>
  page(
    '# Field schemas',
    `> The published schemas opentide knows field names from. ${schemasSay(index)} ${day(index)}`,
    ...index.schemas.flatMap(({ title, languages, crate, proved, proofs }) => [
      `## ${title}`,
      `Used by ${languages.join(', ')}. ${proved ? `${many(proved, 'proved function', 'proved functions')}.` : 'No proof yet.'}${crate < 0 ? '' : ` [All about ${index.crates[crate].id}](${at(crateUrl(index.crates[crate].id))})`}`,
      proofs.map((proof) => statement(index, index.proofs[proof])).join('\n'),
    ]),
  );

const assumptions = (found: Index['assumptions']) => found.map(({ what, why }) => `- ${fromHtml(what)}. Why: ${fromHtml(why)}`).join('\n');
export const assumptionsMarkdown = (index: Index) =>
  page(
    '# What we assume',
    `> What our proofs start from and do not prove. If one of these were wrong, the proofs that use it would no longer hold. ${day(index)}`,
    '## The checker itself',
    assumptions(index.assumptions.filter(({ on }) => on.includes('tools'))),
    '## Rust’s standard library',
    assumptions(index.assumptions.filter(({ on }) => on.includes('std'))),
    ...index.crates.flatMap(({ title }, i) => {
      const found = index.assumptions.filter(({ on }) => on.includes(i));
      return found.length ? [`## ${title}`, assumptions(found)] : [];
    }),
  );

export function crateMarkdown(index: Index, i: number): string {
  const crate = index.crates[i];
  const proofs = index.proofs.filter(({ crates }) => crates.includes(i));
  const modules = index.modules.filter((module) => module.crate === i);
  const found = index.assumptions.filter(({ on }) => on.includes(i));
  return page(
    `# ${crate.title}`,
    `> ${crate.about}`,
    `${number(crate.proved)} of ${number(share(crate).all)} functions have a proved contract. ${day(index)}`,
    proofs.length ? '## What is proved' : '',
    proofs.map((proof) => statement(index, proof)).join('\n'),
    modules.length ? '## Contracts' : '',
    modules.map((module) => `- [${moduleName(module)}](${at(moduleUrl(index, module))}): ${fromHtml(module.about)}`).join('\n'),
    found.length ? '## What it assumes' : '',
    assumptions(found),
    crate.docs ? '## About this part' : '',
    fromHtml(crate.docs),
  );
}

export function moduleMarkdown(index: Index, i: number, data: ModulePage): string {
  const own = index.modules[i];
  const crate = index.crates[own.crate];
  const item = (item: Item) => [`### ${item.n}`, `${kindOf(item)}.`, fromHtml(item.d ?? ''), `\`\`\`rust\n${contract(item)}\n\`\`\``];
  const section = (kind: Item['k'], title: string) => {
    const items = data.f.filter(({ k }) => k === kind);
    return items.length ? [`## ${title}`, ...items.flatMap(item)] : [];
  };
  return page(
    `# ${moduleName(own)}`,
    `> A module of [${crate.title}](${at(crateUrl(crate.id))}), \`opentide-${crate.id}\`. ${day(index)}`,
    index.proofs
      .filter(({ modules }) => modules.includes(i))
      .map(({ says, rest }) => fromHtml(`${says} ${rest}`))
      .join('\n\n'),
    fromHtml(data.d),
    ...section('exec', 'Functions'),
    ...section('proof', 'Theorems'),
    ...section('spec', 'Definitions'),
  );
}
