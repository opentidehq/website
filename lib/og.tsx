import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { appDescription, appName } from '@/lib/shared';

export const ogSize = { width: 1200, height: 630 } as const;

export type OgImageProps = {
  title: string;
  description?: string;
  eyebrow?: string;
};

const GEIST_CDN = 'https://cdn.jsdelivr.net/fontsource/fonts/geist@5.2.8';

type OgFonts = NonNullable<ConstructorParameters<typeof ImageResponse>[1]>['fonts'];

let fontsPromise: Promise<OgFonts> | undefined;
let markPromise: Promise<string> | undefined;

async function loadOgFonts() {
  fontsPromise ??= Promise.all(
    ([400, 600] as const).map(async (weight) => {
      const response = await fetch(`${GEIST_CDN}/latin-${weight}-normal.ttf`);
      if (!response.ok) throw new Error(`Failed to load Geist ${weight}: ${response.status}`);
      return { name: 'Geist', data: await response.arrayBuffer(), weight, style: 'normal' as const };
    }),
  ).catch((error: unknown) => {
    fontsPromise = undefined;
    throw error;
  });
  return fontsPromise;
}

async function loadOgMark() {
  markPromise ??= readFile(join(process.cwd(), 'public/brand/svg/icon-inverse.svg')).then(
    (file) => `data:image/svg+xml;base64,${file.toString('base64')}`,
  );
  return markPromise;
}

function clip(text: string, max: number) {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed
    .slice(0, max)
    .replace(/\s+\S*$/, '')
    .trimEnd()}…`;
}

function titleSize(title: string) {
  if (title.length > 72) return 62;
  if (title.length > 40) return 76;
  return 96;
}

/** Strokes of the current, along the foot of the card. The same card always gets the same water. */
function currents() {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 520 }, () => {
    const x = random() * 1240 - 20;
    const depth = random();
    const y = 524 + depth * 110 + Math.sin(x / 130 + depth * 3) * 14;
    const slope = Math.cos(x / 130 + depth * 3) * 0.108;
    const length = 12 + random() * 20;
    return `M${x.toFixed(1)} ${y.toFixed(1)}l${length.toFixed(1)} ${(length * slope).toFixed(1)}`;
  }).join('');
}

const BLUE = '#001489';
const YELLOW = '#ffcc00';
const SKY = '#aebcff';
const RED = '#ff6b5e';

/** The home page's headline in its colours. Satori wraps words, not spans, so each is its own. */
const Headline = () => (
  <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 22 }}>
    {defaultOgProps.title.split(' ').map((word) => (
      <span key={word} style={{ color: word === 'Catch' ? YELLOW : word === 'threats' ? RED : '#fff' }}>
        {word}
      </span>
    ))}
  </div>
);

function OgFrame({ title, description, eyebrow, mark }: OgImageProps & { mark: string }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: BLUE,
        color: '#fff',
        padding: '52px 60px',
        fontFamily: 'Geist',
        position: 'relative',
      }}
    >
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: 'absolute', left: 0, top: 0 }}>
        <path d={currents()} stroke={SKY} strokeOpacity="0.55" strokeWidth="1.6" fill="none" />
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* Satori draws this: next/image does not exist here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src={mark} width={56} height={56} />
          <div style={{ display: 'flex', marginLeft: 16, fontSize: 36, fontWeight: 600, letterSpacing: '-0.04em' }}>{appName}</div>
        </div>
        {eyebrow ? (
          <div style={{ display: 'flex', color: YELLOW, fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em' }}>{eyebrow}</div>
        ) : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 74, maxWidth: 1040 }}>
        <div style={{ display: 'flex', fontSize: titleSize(title), fontWeight: 600, lineHeight: 1.02, letterSpacing: '-0.05em' }}>
          {title === defaultOgProps.title ? <Headline /> : clip(title, 96)}
        </div>
        {description ? (
          <div
            style={{
              display: 'flex',
              marginTop: 24,
              fontSize: 28,
              lineHeight: 1.35,
              letterSpacing: '-0.015em',
              color: '#dfe6ff',
              maxWidth: 900,
            }}
          >
            {clip(description, title.length > 40 ? 110 : 150)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export async function generateOgImage(props: OgImageProps) {
  const mark = await loadOgMark();
  let fonts: OgFonts | undefined;
  try {
    fonts = await loadOgFonts();
  } catch (error) {
    console.warn('OG fonts unavailable; using Satori defaults', error);
  }

  return new ImageResponse(<OgFrame {...props} mark={mark} />, {
    ...ogSize,
    ...(fonts ? { fonts } : {}),
  });
}

export const defaultOgProps: OgImageProps = {
  title: 'Catch the threats in a sea of events.',
  description: appDescription,
};
