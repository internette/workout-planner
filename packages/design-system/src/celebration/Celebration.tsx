'use client';

import { useId, useLayoutEffect, useRef, type CSSProperties, type SyntheticEvent } from 'react';
import { Button } from '../buttons';
import { Sparkle } from '../icons';
import { colors, vars } from '../colors';
import styles from './celebration.module.css';

export interface CelebrationProps {
  open: boolean;
  /** The small capitals over the title, e.g. "New rank". */
  eyebrow: string;
  /** What was reached, e.g. "Novice guardian". */
  title: string;
  /** A line under it, e.g. "Rank 2 of 20 · On to Moonlit apprentice." */
  detail: string;
  /** The emblem's color or gradient, as a CSS value: the gem that forms in the middle. */
  emblem: string;
  /** The button that closes it. Continue by default. */
  actionLabel?: string;
  onClose: () => void;
}

const SPARKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
const SPARK_COLORS = [vars.accent, vars.periwinkle, vars.teal, 'white'];
// Small sparkles that keep twinkling around the gem once it has formed.
const TWINKLES: { left: string; top: string; size: number; delay: string }[] = [
  { left: 'calc(50% - 110px)', top: 'calc(42% - 70px)', size: 14, delay: '1.9s' },
  { left: 'calc(50% + 92px)', top: 'calc(42% - 40px)', size: 11, delay: '2.3s' },
  { left: 'calc(50% - 86px)', top: 'calc(42% + 38px)', size: 10, delay: '2.6s' },
  { left: 'calc(50% + 70px)', top: 'calc(42% + 60px)', size: 13, delay: '2.1s' },
];

/**
 * A transformation sequence for a big moment, such as reaching a new rank: night falls, ribbons and sparkles spiral
 * in, the emblem forms, a flash, then the title. Built on the native <dialog> element, like Dialog: the page behind is
 * inert, Escape closes it, and focus starts on Continue and goes back afterwards.
 */
export function Celebration(props: CelebrationProps) {
  return props.open ? <CelebrationPanel {...props} /> : null;
}

function CelebrationPanel({ eyebrow, title, detail, emblem, actionLabel = 'Continue', onClose }: CelebrationProps) {
  const titleId = useId();
  const subId = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('button')?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const onCancel = (e: SyntheticEvent) => {
    e.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={ref}
      className={styles.overlay}
      aria-labelledby={titleId}
      aria-describedby={subId}
      onCancel={onCancel}
    >
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.night} />
        <div className={`${styles.ribbon} ${styles.r1}`} />
        <div className={`${styles.ribbon} ${styles.r2}`} />
        <div className={`${styles.ribbon} ${styles.r3}`} />
        {SPARKS.map((a, i) => (
          <span
            key={a}
            className={styles.spark}
            style={{ '--a': a + 'deg', animationDelay: 0.1 + (i % 4) * 0.08 + 's' } as CSSProperties}
          >
            <Sparkle size={18} color={SPARK_COLORS[i % SPARK_COLORS.length]} glow={7} glowBlur={6} />
          </span>
        ))}
        <div className={styles.gemWrap}>
          <div className={styles.halo} />
          <div className={styles.gem} style={{ background: emblem }} />
        </div>
        <div className={styles.flash} />
        {TWINKLES.map((s, i) => (
          <span key={i} className={styles.twinkle} style={{ left: s.left, top: s.top, animationDelay: s.delay }}>
            <Sparkle size={s.size} color="white" glow={6} />
          </span>
        ))}
      </div>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h2 id={titleId} className={styles.name}>
          {title}
        </h2>
        <p id={subId} className={styles.sub}>
          {detail}
        </p>
        <div className={styles.action}>
          <Button tone="primary" size="lg" glow onClick={onClose}>
            {actionLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
