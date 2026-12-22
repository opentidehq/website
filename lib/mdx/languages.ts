import type { LanguageRegistration } from 'shiki';
import cql from './grammars/cql.tmLanguage.json' with { type: 'json' };
import datadog from './grammars/datadog.tmLanguage.json' with { type: 'json' };
import eql from './grammars/eql.tmLanguage.json' with { type: 'json' };
import esql from './grammars/esql.tmLanguage.json' with { type: 'json' };
import exabeam from './grammars/exabeam.tmLanguage.json' with { type: 'json' };
import falco from './grammars/falco.tmLanguage.json' with { type: 'json' };
import kql from './grammars/kql.tmLanguage.json' with { type: 'json' };
import kuery from './grammars/kuery.tmLanguage.json' with { type: 'json' };
import lucene from './grammars/lucene.tmLanguage.json' with { type: 'json' };
import s1ql from './grammars/s1ql.tmLanguage.json' with { type: 'json' };
import sigma from './grammars/sigma.tmLanguage.json' with { type: 'json' };
import spl from './grammars/spl.tmLanguage.json' with { type: 'json' };
import tide from './grammars/tide.tmLanguage.json' with { type: 'json' };
import yara from './grammars/yara.tmLanguage.json' with { type: 'json' };
import yaral from './grammars/yaral.tmLanguage.json' with { type: 'json' };

/**
 * opentide's own highlighter, for the code blocks of the site: the query languages, and `tide`, the
 * YAML of a threat, an objective or a rule with its queries coloured inside. Each grammar is copied
 * verbatim from opentidehq/opentide `highlights/generated/` (written by `opentide-lsp
 * generate-highlights` from the frozen HighlightSpec), so a fence on the site colours like the
 * editor. Refresh the copies when opentide changes the grammars.
 */
const language = (name: string, displayName: string, grammar: object, aliases: string[] = []): LanguageRegistration => ({
  ...(grammar as LanguageRegistration),
  // Shiki keys a fence by `name`; the generated files name themselves "opentide kql".
  name,
  displayName,
  aliases,
});

export const EXTRA_LANGUAGES: LanguageRegistration[] = [
  language('kql', 'KQL', kql, ['kusto']),
  language('spl', 'SPL', spl),
  language('esql', 'ES|QL', esql),
  language('eql', 'EQL', eql),
  language('kuery', 'Kibana KQL', kuery),
  language('lucene', 'Lucene', lucene),
  language('cql', 'CQL', cql, ['logscale']),
  language('s1ql', 'S1QL', s1ql),
  language('falco', 'Falco', falco),
  language('datadog', 'Datadog search', datadog),
  language('exabeam', 'Exabeam Query Language', exabeam),
  language('yara', 'YARA', yara),
  language('yaral', 'YARA-L', yaral, ['yara-l', 'yl2']),
  language('sigma', 'Sigma', sigma),
  language('tide', 'opentide YAML', tide),
];
