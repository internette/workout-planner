'use client';

import { useEffect, useState } from 'react';
import { Card } from '../../src/card';
import { Countdown } from '../../src/countdown';
import { DocPage, h2, note } from '../docs';

const fmt = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

export default function CountdownPage() {
  const [left, setLeft] = useState(45);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => (s <= 0 ? 45 : s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <DocPage title="Countdown">
      <p style={{ ...note, marginTop: 8 }}>
        A clock running out: a ring with the time left inside, and what it&apos;s for beside it. Import it from{' '}
        <code>@moonshot/design-system/countdown</code>. The screen keeps the time and passes it in: <code>pct</code> left
        out of 100, the time left as <code>label</code>, the whole time as <code>total</code>, and <code>secLeft</code>{' '}
        so the last three seconds can pulse.
      </p>

      <h2 id="tones" style={h2}>Tones</h2>
      <p style={note}>
        <code>work</code> draws the ring in the accent, for something under way such as a timed set; <code>rest</code> in
        periwinkle, for a break.
      </p>
      <Card>
        <Countdown pct={(left / 45) * 100} label={fmt(left)} total="0:45" secLeft={left} tone="work" eyebrow="Now" name="Dead Hang" line="Set 2 of 3" />
        <Countdown pct={60} label="0:54" total="1:30" secLeft={54} tone="rest" eyebrow="Up next" name="Plank" line="Rest" />
      </Card>

      <h2 id="accessibility" style={h2}>Accessibility</h2>
      <p style={note}>
        The ring is hidden from screen readers and isn&apos;t read out each second: the screen announces the start and
        the end instead. With reduced motion the ring steps instead of sliding, and the last seconds don&apos;t pulse.
      </p>
    </DocPage>
  );
}
