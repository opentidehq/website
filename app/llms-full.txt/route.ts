import { getDiagnostics, getDiagnosticText, getLLMText, source } from '@/lib/source';

export const revalidate = false;

export async function GET() {
  const { diagnostics } = await getDiagnostics();
  const texts = await Promise.all([...source.getPages().map(getLLMText), ...diagnostics.map(getDiagnosticText)]);

  return new Response(texts.join('\n\n'));
}
