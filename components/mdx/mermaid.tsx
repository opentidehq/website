'use client';

import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';

const THEME = {
  fontFamily: 'var(--sans)',
  fontSize: '16px',
  primaryColor: '#ffffff',
  primaryTextColor: '#001489',
  primaryBorderColor: '#001489',
  secondaryColor: '#edf1fd',
  secondaryBorderColor: '#001489',
  tertiaryColor: '#edf1fd',
  tertiaryBorderColor: '#d3dbf5',
  tertiaryTextColor: '#001489',
  lineColor: '#001489',
  textColor: '#001489',
  mainBkg: '#ffffff',
  nodeBorder: '#001489',
  clusterBkg: '#edf1fd',
  clusterBorder: '#d3dbf5',
  edgeLabelBackground: '#ffffff',
  noteBkgColor: '#ffcc00',
  noteTextColor: '#001489',
  noteBorderColor: '#ffcc00',
  actorBkg: '#001489',
  actorTextColor: '#ffffff',
  actorBorder: '#001489',
  signalColor: '#001489',
  signalTextColor: '#001489',
};

/** A diagram from a ```mermaid block. It is drawn once it is near the screen; until then its source shows. */
export function Mermaid({ chart }: { chart: string }) {
  const id = useId().replace(/\W/g, '');
  const box = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>();

  useEffect(() => {
    let gone = false;
    async function draw() {
      const { default: mermaid } = await import('mermaid');
      mermaid.initialize({ startOnLoad: false, theme: 'base', themeVariables: THEME, securityLevel: 'strict' });
      try {
        const drawn = await mermaid.render(`mermaid-${id}`, chart.trim());
        if (!gone) setSvg(drawn.svg);
      } catch {
        // The source stays, which still says what the diagram does.
      }
    }
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        void draw();
      },
      { rootMargin: '600px' },
    );
    if (box.current) near.observe(box.current);
    return () => {
      gone = true;
      near.disconnect();
    };
  }, [chart, id]);

  const wide = Number(svg?.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+)/)?.[1] ?? 0);
  return svg ? (
    <div className="chart" style={{ '--wide': wide } as CSSProperties} dangerouslySetInnerHTML={{ __html: svg }} />
  ) : (
    <div ref={box} className="chart">
      <pre>{chart}</pre>
    </div>
  );
}
