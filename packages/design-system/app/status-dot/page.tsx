import { Card } from '../../src/card';
import { Pips, StatusDot, StepGems, type DayStatus } from '../../src/status-dot';
import { Text } from '../../src/typography';
import { DocPage, h2, note } from '../docs';

export const metadata = { title: 'Status dot — Design system' };

const ALL: [DayStatus, string][] = [
  ['planned', 'Planned'],
  ['done', 'Done'],
  ['partly', 'Partly done'],
  ['missed', 'Missed'],
  ['shielded', 'Shielded'],
  ['rest', 'Rest'],
];
const row: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18 };
const item: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6 };

export default function StatusDotPage() {
  return (
    <DocPage title="Status dot">
      <p style={{ ...note, marginTop: 8 }}>
        Where a day or a session stands, as a small mark. Import <code>StatusDot</code>, <code>Pips</code> and <code>StepGems</code> from{' '}
        <code>@moonshot/design-system/status-dot</code>. Each status has a shape of its own, not only a color: done is a
        filled dot, planned a ring, missed a hollow diamond, partly done a half-filled dot, shielded a small solid shield, and a
        rest day a short dash.
      </p>
      <p style={note}>
        Shielded is a missed day that a streak shield covered: the streak holds, but the day doesn&apos;t add to it. It is
        drawn in periwinkle deep, the shield&apos;s color, which is 3:1 or more on white, the page and every tint. The{' '}
        <code>Shield</code> icon (Icons page) is the same shape at full size.
      </p>

      <h2 id="statuses" style={h2}>Statuses</h2>
      <p style={note}>
        <code>sm</code> (the default) under a date: the week strip, the month grid and the key. <code>md</code> at the end
        of a week row.
      </p>
      <Card>
        <div style={row}>
          {ALL.map(([s, name]) => (
            <span key={s} style={item}>
              <StatusDot status={s} />
              <Text variant="body" tone="muted">{name}</Text>
            </span>
          ))}
        </div>
        <div style={{ ...row, marginTop: 16 }}>
          {ALL.map(([s, name]) => (
            <span key={s} style={item}>
              <StatusDot status={s} size="md" />
              <Text variant="body" tone="muted">{name}</Text>
            </span>
          ))}
        </div>
      </Card>

      <h2 id="selected" style={h2}>Selected</h2>
      <p style={note}>
        <code>selected</code> draws it in white, for a mark on the accent: the selected day.
      </p>
      <div style={{ ...row, background: 'var(--color-accent)', padding: 16, borderRadius: 'var(--radius-md)' }}>
        {ALL.map(([s]) => (
          <StatusDot key={s} status={s} selected />
        ))}
      </div>

      <h2 id="pips" style={h2}>Pips</h2>
      <p style={note}>
        <code>Pips</code> is one dot per step, filled in the accent once done: an exercise&apos;s sets, beside &ldquo;Set 2
        of 3&rdquo;.
      </p>
      <Card>
        <Pips pips={[true, true, false]} />
      </Card>

      <h2 id="step-gems" style={h2}>Step gems</h2>
      <p style={note}>
        <code>StepGems</code> shows where someone is in a run of steps: one gem per step, lit in the gem gradient up to the
        one on screen and grey after. Customize your experience, the tour and the program wizard use it beside Back.
        Give it a <code>label</code> such as &ldquo;Step 3 of 6&rdquo;; it&apos;s read out as that.
      </p>
      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <StepGems step={1} steps={6} label="Step 1 of 6" />
          <StepGems step={3} steps={6} label="Step 3 of 6" />
          <StepGems step={6} steps={6} label="Step 6 of 6" />
        </div>
      </Card>

      <h2 id="accessibility" style={h2}>Accessibility</h2>
      <p style={note}>
        Step gems are read out as their label. The status dot and pips are hidden from screen readers. Say the status in words beside the mark, or in the name of the control it
        sits in (&ldquo;Monday, completed&rdquo;).
      </p>
    </DocPage>
  );
}
