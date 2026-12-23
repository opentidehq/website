'use client';

import { useEffect, useRef, useState } from 'react';
import { useCalm } from './stage';
import styles from './python-to-rust.module.css';

/* data/catalogs/falco/defaults.toml, as it is written in the repository */
const BEFORE =
  'name = "miner_domains"\nitems = ["asia1.ethpool.org", "ca.minexmr.com", "cn.stratum.slushpool.com", "de.minexmr.com", "eth-ar.dwarfpool.com", "eth-asia1.nanopool.org", "eu1.ethermine.org", "fr.minexmr.com", "';
const WORD = 'mine.moneropool.com';
const AFTER =
  '", "mine.xmrpool.net", "pool.minexmr.com", "pool.monero.hashvault.pro", "pool.supportxmr.com", "sg.minexmr.com", "stratum-eth.antpool.com", "xmr.crypto-pool.fr", "xmr.pool.minergate.com"]';
const TEXT = BEFORE + WORD + AFTER;

/* the same file, zstd level 19: bytes from the middle of the frame */
const BYTES =
  '5946947d4be035a88920ef5f3f212a3b3493968261c743bb9b97246244ae57a9b41a515dc6441fcc18820c024483d691082f6cdd9c160d445bef156bcc40f0fef549b23ed15f7e82120ba0b41d43920e08d8487a95d5b9dfaeb261e159f1f59282df0774e1e7e0dc4af322bc63e4788264370613ddc27b125a482ed90f5a38a252a95eb36fcad2db7af4ae7e74a09fb5650888d78a02c68fd53ef476f6c41a0477279e6676b2dc5d758b670321a7f067606f6da811d8d169a7c82eedcc958e12cd6df50c46da649f69ec4f2143f3323e96be4a90207f66548c339d5475da23ca55a11c1ac87258bf7554f15132e2382e7632de24061f4d53e428404e5309ad09c40b7925b96bea8f7798c7d8c5f4a444ccb4715908c32167ba0c16f8cb4f106d0194e16bb3c3706f903764208ac40cd';

/** When a character turns, between 0 and 1. */
function turn(i: number) {
  const value = Math.sin(i * 91.7) * 43758.5453;
  return (value - Math.floor(value)) * 0.8 + (i / TEXT.length) * 0.2;
}

function mix(amount: number) {
  if (amount <= 0) return TEXT;
  let out = '';
  for (let i = 0; i < TEXT.length; i++) {
    out += turn(i) < amount && TEXT[i] !== '\n' ? BYTES[i % BYTES.length] : TEXT[i];
  }
  return out;
}

export function CoinMiner() {
  const calm = useCalm();
  const [packed, setPacked] = useState(false);
  const [amount, setAmount] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const goal = packed ? 1.01 : 0;
    if (from.current === goal) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const gone = last ? (now - last) / 900 : 0;
      last = now;
      const next = calm ? goal : from.current + Math.sign(goal - from.current) * Math.min(Math.abs(goal - from.current), gone);
      from.current = next;
      setAmount(next);
      if (next !== goal) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [packed, calm]);

  const text = mix(amount);
  const clean = amount > 0.5;
  return (
    <div className={styles.miner}>
      <div className={styles.minerHead}>
        <span>opentide.exe</span>
        <div className={styles.toggle} role="group" aria-label="How the list is stored">
          <button type="button" aria-pressed={!packed} onClick={() => setPacked(false)}>
            As text
          </button>
          <button type="button" aria-pressed={packed} onClick={() => setPacked(true)}>
            Compressed
          </button>
        </div>
      </div>
      <pre aria-hidden="true" className={styles.bytes}>
        {text.slice(0, BEFORE.length)}
        <mark data-clean={clean || undefined}>{text.slice(BEFORE.length, BEFORE.length + WORD.length)}</mark>
        {text.slice(BEFORE.length + WORD.length)}
      </pre>
      <p className={styles.scan} data-clean={clean || undefined} aria-live="polite">
        <span>ClamAV</span>
        {clean ? 'OK' : 'Win.Coinminer.Generic-7150608-0 FOUND'}
      </p>
    </div>
  );
}
