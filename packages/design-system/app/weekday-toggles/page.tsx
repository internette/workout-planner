'use client';

import { useState } from 'react';
import { Card } from '../../src/card';
import { WeekdayToggles } from '../../src/weekday-toggles';
import { DocPage, h2, note } from '../docs';

export default function WeekdayTogglesPage() {
  const [days, setDays] = useState([1, 3, 5]);
  const toggle = (d: number) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  return (
    <DocPage title="Weekday toggles">
      <p style={{ ...note, marginTop: 8 }}>
        A week&apos;s days, Sunday first, each a round button that turns on or off: the days a workout goes on. Import
        it from <code>@moonshot/design-system/weekday-toggles</code>. Give it the <code>days</code> that are on (0 is
        Sunday), <code>onToggle</code> and a <code>label</code> for screen readers.
      </p>

      <h2 id="example" style={h2}>Example</h2>
      <p style={note}>
        Seven across at any width: each shrinks on a narrow card rather than wrapping the week onto two lines. Each says
        whether it&apos;s on (<code>aria-pressed</code>) and is named in full (&ldquo;Monday&rdquo;). Pass{' '}
        <code>letters</code> and <code>names</code> for another language.
      </p>
      <Card>
        <WeekdayToggles label="Days" days={days} onToggle={toggle} />
      </Card>
    </DocPage>
  );
}
