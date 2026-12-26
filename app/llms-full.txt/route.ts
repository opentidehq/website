import { referenceNames } from '@/lib/diagnostics';
import { getDiagnosticText, getLLMText, getReferences, source } from '@/lib/source';

export const revalidate = false;

export async function GET() {
  const references = await getReferences();
  const codes = referenceNames.flatMap((name) => references[name].diagnostics.map((diagnostic) => getDiagnosticText(name, diagnostic)));
  const texts = await Promise.all([...source.getPages().map(getLLMText), ...codes]);

  return new Response(texts.join('\n\n'));
}
