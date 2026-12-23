'use client';

import { useEffect, useRef, useState } from 'react';
import { chance, clamp, COLORS, mix, smooth, stage, type Stage } from './stage';
import { Tint } from './parts';
import { useSeen } from './use-seen';
import styles from './figures.module.css';

/**
 * The prover, from a rule to a verdict. Traces run along the top: any number of them go into the folds
 * and a few cases come out. Below is what leaves the chosen step, for the count in ten-minute slots.
 */
const STEPS: { name: string; proved: boolean; title: string; text: string; out: string; gives: string }[] = [
  {
    name: 'Rule',
    proved: false,
    title: 'A query and its contract',
    text: 'Both are in the rule file. An agent writes them, and a person reads the contract in English.',
    gives: 'What goes in',
    out: `| summarize Failures = count()
    by User, bin(Time, 10m)
| where Failures >= 20`,
  },
  {
    name: 'Parse',
    proved: false,
    title: 'Read the query',
    text: 'The parsers that opentide already has turn the text into a tree. They follow the platforms, so they change often and are not proved. That is why the next step exists.',
    gives: 'A tree',
    out: `summarize
├─ Failures = count()
└─ by
   ├─ User
   └─ bin(Time, 10m)
where
└─ Failures >= 20`,
  },
  {
    name: 'Check the tree',
    proved: true,
    title: 'Check the parser’s work',
    text: 'A small proved program compares the tree with the text and with the grammar of the language. A tree with a mistake is turned down, and there is no verdict.',
    gives: 'A tree that can be relied on',
    out: `every character is in one token       yes
every node follows the grammar        yes
operators bind in the right order     yes`,
  },
  {
    name: 'Lower',
    proved: true,
    title: 'Say everything the query leaves unsaid',
    text: 'The query and the contract both become MIR. From here on, no step knows which language the query was written in.',
    gives: 'The MIR',
    out: `Filter(count >= 20)
└ Reduce { count by user, every 10m
           edge: in the later slot
           no user: one group, "" }
  └ Filter(failure)
    └ Source(sign-ins)`,
  },
  {
    name: 'Fold',
    proved: true,
    title: 'Fold every log onto a few cases',
    text: 'Each node of the MIR says which folds can pass through it. For this rule, any number of runs, accounts and events come down to two numbers.',
    gives: 'The cases',
    out: `any number of runs        1
any number of accounts    1
any number of events      a before the edge
                          b after it`,
  },
  {
    name: 'Decide',
    proved: true,
    title: 'Ask for numbers that break the rule',
    text: 'What is left is simple logic and arithmetic, and each kind has its own procedure. It writes down how it got to its answer.',
    gives: 'A counterexample or a proof',
    out: `missed if    a + b >= 20
             a <= 19
             b <= 19
found        a = 10
             b = 10`,
  },
  {
    name: 'Check the answer',
    proved: true,
    title: 'Check it again, from the start',
    text: 'A separate program unfolds the case into real events and runs the rule on them, or goes through the proof line by line. Only its answer counts.',
    gives: 'An answer that counts',
    out: `replay       10 failures, then 10 more
contract     asks for an alert
query        returns no row
accepted     yes`,
  },
  {
    name: 'Verdict',
    proved: false,
    title: 'Proved, or refuted with an example',
    text: 'A refuted rule comes with a trace that breaks it. When opentide cannot decide, it says so and says why. It never rounds up to “proved”.',
    gives: 'What you read',
    out: `refuted
  10:25 to 10:30   10 failures   chen
  10:30 to 10:35   10 failures   chen
  no alert`,
  },
];
const COUNT = 150;

export function Pipeline() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Stage>(null);
  const live = useRef(0);
  const [box, seen] = useSeen<HTMLDivElement>();
  const [step, setStep] = useState(0);
  const [own, setOwn] = useState(false);
  const playing = seen === 'moving' && !own && step < STEPS.length - 1;

  useEffect(() => {
    live.current = step;
    scene.current?.wake();
  }, [step]);
  useEffect(() => {
    if (!playing) return;
    const next = setTimeout(() => setStep(step + 1), 5200);
    return () => clearTimeout(next);
  }, [playing, step]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let time = 40;
    let light = 0;
    // The traces fold together over the fifth step.
    const FOLD = 4 / STEPS.length;
    const END = 5 / STEPS.length;
    const current = stage(el, {
      step(dt) {
        time += dt;
        light += (live.current - light) * (1 - Math.exp(-dt * 6));
        if (current.calm) light = live.current;
        return !current.calm;
      },
      draw(g, w, h) {
        const wide = w / STEPS.length;
        g.fillStyle = 'rgba(255,255,255,.1)';
        g.fillRect(light * wide, 0, wide - 6, h);
        g.lineCap = 'round';
        for (let i = 0; i < COUNT; i++) {
          const v = (chance(i) + time * (0.035 + 0.02 * chance(i + 500))) % 1;
          const lane = chance(i + 900) - 0.5;
          const together = smooth((v - FOLD) / (END - FOLD));
          const case3 = (Math.floor(chance(i + 40) * 3) - 1) * 0.16;
          const y = h / 2 + mix(lane, mix(case3, 0, smooth((v - 5.9 / 8) / 0.05)), together) * (h - 14);
          // Many traces share a case, so most strokes end where they meet it.
          if (v > END && i % 5) continue;
          const last = v > 7 / STEPS.length;
          const x = v * w;
          const here = Math.abs((v * STEPS.length - 0.5) - light) < 0.6;
          g.strokeStyle = last ? COLORS.sun : here ? COLORS.white : '#7f92e6';
          g.lineWidth = last ? 3 : mix(1.6, 2.4, together);
          g.globalAlpha = clamp(v * 30) * clamp((1 - v) * 30);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + mix(7, 12, together), y + lane * 4 * (1 - together));
          g.stroke();
        }
        g.globalAlpha = 1;
      },
    });
    scene.current = current;
    return () => current.destroy();
  }, []);

  const { title, text, out, gives, proved } = STEPS[step];
  return (
    <div ref={box} className={`${styles.panel} ${styles.pipeline}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.name}>
            <button
              type="button"
              aria-current={i === step ? 'step' : undefined}
              data-proved={s.proved || undefined}
              onPointerEnter={(e) => {
                if (e.pointerType === 'touch') return;
                setOwn(true);
                setStep(i);
              }}
              onClick={() => {
                setOwn(true);
                setStep(i);
              }}
            >
              {s.name}
            </button>
          </li>
        ))}
      </ol>
      <p className={styles.bar}>Proved in Verus, once, when opentide is built</p>
      <div className={styles.stagebox}>
        <div aria-live={own ? 'polite' : undefined}>
          <h4>{title}</h4>
          <p>{text}</p>
          <p className={styles.trust} data-proved={proved || undefined}>
            {proved ? 'This step is proved in Verus.' : step === 1 ? 'Not proved. Its result is checked.' : step ? 'Shown in the editor, the CLI and the pull request.' : 'Written by an agent, reviewed by a person.'}
          </p>
        </div>
        <div>
          <p className={styles.gives}>{gives}</p>
          <pre className={styles.code} aria-label={gives}>
            <code>
              {out.split('\n').map((line, i) => (
                <span key={i} className={styles.line}>
                  <Tint>{line}</Tint>
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}
