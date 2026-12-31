import { generateOgImage } from '@/lib/og';

export const dynamic = 'force-static';

export const GET = () =>
  generateOgImage({
    title: 'What opentide can promise.',
    description: 'A test checks the cases someone thought of. A proof checks every case there is.',
    eyebrow: 'Proofs',
  });
