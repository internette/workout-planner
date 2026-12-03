'use client';

import { useState } from 'react';
import { Card } from '../../src/card';
import { Stepper } from '../../src/stepper';
import { DocPage, h2, note } from '../docs';

const line: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 };
const label: React.CSSProperties = { fontSize: 'var(--text-sm)', color: 'var(--color-slate)' };

// Only digits and one point stay: what the app's weight fields keep.
const numeric = (t: string) => t.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
const step = (v: string, by: number) => String(Math.max(0, (parseFloat(v) || 0) + by));

export default function StepperPage() {
  const [weight, setWeight] = useState('40');
  const [reps, setReps] = useState('8');
  const [rowWeight, setRowWeight] = useState('40');

  return (
    <DocPage title="Stepper">
      <p style={{ ...note, marginTop: 8 }}>
        − and + around a number, for a weight or reps. Tap a button to step, or tap the number to type it. Import it
        from <code>@moonshot/design-system/stepper</code>. The caller keeps the value as text and decides the step
        (5 lb for free weights, 10 lb for machines and cables).
      </p>

      <h2 id="large" style={h2}>Large</h2>
      <p style={note}>
        <code>size=&quot;lg&quot;</code> (the default): 44px buttons. Use it on the set card during a workout and in
        a form, with its label on the left of the row.
      </p>
      <Card pad="md">
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={line}>
            <span style={label}>Weight</span>
            <Stepper
              value={weight}
              onChange={(t) => setWeight(numeric(t))}
              onLess={() => setWeight((v) => step(v, -5))}
              onMore={() => setWeight((v) => step(v, 5))}
              label="Weight in pounds"
              lessLabel="5 lb lighter"
              moreLabel="5 lb heavier"
              unit="lb"
            />
          </div>
          <div style={line}>
            <span style={label}>Reps</span>
            <Stepper
              value={reps}
              inputMode="numeric"
              onChange={(t) => setReps(t.replace(/\D/g, ''))}
              onLess={() => setReps((v) => step(v, -1))}
              onMore={() => setReps((v) => step(v, 1))}
              label="Reps"
              lessLabel="One rep fewer"
              moreLabel="One rep more"
            />
          </div>
        </div>
      </Card>

      <h2 id="small" style={h2}>Small</h2>
      <p style={note}>
        <code>size=&quot;sm&quot;</code>: 36px buttons that still take a 44px tap. Use it inside a row of a list, such
        as an exercise in Edit, so the row stays on one line.
      </p>
      <Card pad="md">
        <div style={line}>
          <div>
            <strong>Goblet Squat</strong>
            <div style={label}>3 × 8 · 90 sec rest</div>
          </div>
          <Stepper
            size="sm"
            value={rowWeight}
            onChange={(t) => setRowWeight(numeric(t))}
            onLess={() => setRowWeight((v) => step(v, -5))}
            onMore={() => setRowWeight((v) => step(v, 5))}
            label="Goblet Squat weight in pounds"
            lessLabel="5 lb less on Goblet Squat"
            moreLabel="5 lb more on Goblet Squat"
            unit="lb"
          />
        </div>
      </Card>

      <h2 id="accessibility" style={h2}>Accessibility</h2>
      <p style={note}>
        The three parts are a group named by <code>label</code>, and the box carries the same name. Give − and + their
        own names with <code>lessLabel</code> and <code>moreLabel</code>, saying the step (&quot;5 lb lighter&quot;),
        since a screen reader can&apos;t see the sign. The unit is hidden from screen readers, so put it in the label
        (&quot;Weight in pounds&quot;). Tapping the number selects it, ready to type over, and the phone shows a
        number keyboard.
      </p>
    </DocPage>
  );
}
