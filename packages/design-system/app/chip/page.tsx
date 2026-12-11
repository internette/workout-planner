'use client';

import { useState } from 'react';
import { Chip, ChipGroup, ChoiceChips } from '../../src/chip';
import { Calendar, Clock, Close, Repeat } from '../../src/icons';
import { IconButton } from '../../src/buttons';
import { Card } from '../../src/card';
import { Text } from '../../src/typography';
import { DocPage, h2, note } from '../docs';

const row: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: '18px 20px', background: 'var(--color-canvas)', borderRadius: 'var(--radius-lg)', boxShadow: 'inset 0 0 0 1px var(--color-line)' };

const zones = ['Recovery', 'Endurance', 'Tempo', 'Intervals'];
const areas = ['Core', 'Arms', 'Back', 'Legs'];

export default function ChipPage() {
  const [zone, setZone] = useState('Endurance');
  const [picked, setPicked] = useState<string[]>(['Core', 'Legs']);
  const [scope, setScope] = useState('all');
  const toggle = (a: string) => setPicked((p) => (p.includes(a) ? p.filter((x) => x !== a) : [...p, a]));

  return (
    <DocPage title="Chip">
      <p style={{ ...note, marginTop: 8 }}>
        A small pill for a fact, a tag or a choice. Import it from <code>@moonshot/design-system/chip</code>. Give it an{' '}
        <code>onClick</code> (or use the choice tone) and it becomes a button; otherwise it is a plain label.
      </p>

      <h2 id="info" style={h2}>Info</h2>
      <p style={note}>
        White, for a fact about what is on screen: a date, a duration, a tag. With an <code>onClick</code> it lifts on
        hover.
      </p>
      <div style={row}>
        <Chip icon={<Clock color="var(--color-muted)" size={15} />}>~50 min</Chip>
        <Chip>Legs</Chip>
        <Chip icon={<Calendar color="var(--color-muted)" size={15} />} onClick={() => undefined}>
          Thu, Sep 17
        </Chip>
      </div>

      <h2 id="accent" style={h2}>Accent</h2>
      <p style={note}>The solid accent, for something that is switched on. A trailing slot holds a small action.</p>
      <div style={row}>
        <Chip tone="accent" icon={<Repeat color="var(--color-surface)" size={15} />}>
          Weekly
        </Chip>
        <Chip
          tone="accent"
          icon={<Repeat color="var(--color-surface)" size={15} />}
          trailing={
            <IconButton label="End this series" size="xs">
              <Close color="color-mix(in srgb, var(--color-surface) var(--alpha-7), transparent)" strokeWidth={2.2} size={13} />
            </IconButton>
          }
        >
          Weekly series
        </Chip>
      </div>

      <h2 id="choice" style={h2}>Choice</h2>
      <p style={note}>
        A selectable option, in the accent when <code>selected</code> and exposed with <code>aria-pressed</code>. Use it one
        at a time for a single choice, or several at once for a multi-select. Unselected choices are canvas-colored,
        so place them on a white card.
      </p>
      <div style={{ ...row, flexDirection: 'column', alignItems: 'flex-start', background: 'var(--color-surface)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {zones.map((z) => (
            <Chip key={z} tone="choice" size="md" selected={zone === z} onClick={() => setZone(z)}>
              {z}
            </Chip>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {areas.map((a) => (
            <Chip key={a} tone="choice" size="md" selected={picked.includes(a)} onClick={() => toggle(a)}>
              {a}
            </Chip>
          ))}
        </div>
      </div>

      <h2 id="on-the-page" style={h2}>On the page</h2>
      <p style={note}>
        Choice chips sit on a white card by default. On the page itself, pass <code>surface=&quot;page&quot;</code>:
        unpicked chips turn white so the page&apos;s tint doesn&apos;t swallow them.
      </p>
      <div style={row}>
        {['All', 'Week', '30 days', 'Range'].map((s) => (
          <Chip key={s} tone="choice" surface="page" selected={scope === s.toLowerCase()} onClick={() => setScope(s.toLowerCase())}>
            {s}
          </Chip>
        ))}
      </div>

      <h2 id="groups" style={h2}>Groups</h2>
      <p style={note}>
        <code>ChipGroup</code> lays chips side by side, wrapping onto more lines; give it a <code>label</code> and it
        is a named group for screen readers. <code>ChoiceChips</code> is a single choice made of choice chips, for a
        few options where a segmented control would cut off the last. <code>compact</code> brings them closer on the
        narrowest phones, so a short row stays on one line.
      </p>
      <div style={{ ...row, background: 'var(--color-surface)' }}>
        <ChoiceChips label="Effort" options={zones.map((z) => ({ value: z, label: z }))} value={zone} onChange={setZone} />
      </div>
      <div style={{ ...row, marginTop: 10 }}>
        <ChipGroup label="Facts">
          <Chip>Legs</Chip>
          <Chip>Core</Chip>
          <Chip>~45 min</Chip>
        </ChipGroup>
      </div>

      <h2 id="status" style={h2}>Status</h2>
      <p style={note}>
        What state something is in, like Done, Planned or Partly done: <code>size=&quot;xs&quot;</code> with a status
        tone. It isn&apos;t pressable. The screen picks the tone for each status, since the same status reads
        differently on white and on a tinted row: <code>accent</code> and <code>soft</code> for done,{' '}
        <code>neutral</code> for in progress, partly done or missed, <code>quiet</code> for planned on a tinted surface.
        On white, as in the Chronicle&apos;s session picker, done is soft; on Profile&apos;s tinted week rows, done is
        accent and planned quiet.
      </p>
      <Card>
        <div style={row}>
          <Chip size="xs" tone="accent">Done</Chip>
          <Chip size="xs" tone="soft">Done</Chip>
          <Chip size="xs" tone="neutral">Partly done</Chip>
          <Chip size="xs" tone="quiet" style={{ boxShadow: 'inset 0 0 0 1px var(--color-line)' }}>
            Planned
          </Chip>
        </div>
        <Text variant="body" as="p" tone="muted" style={{ margin: '12px 0 0' }}>
          accent · soft · neutral · quiet (outlined here only so it shows on white)
        </Text>
      </Card>

      <h2 id="count" style={h2}>Count</h2>
      <p style={note}>
        <code>size=&quot;2xs&quot;</code> is the smallest pill, at least round: a count on a button, such as how many
        filters are on, or a short tag squeezed under a name. Hide a count from screen readers when the button&apos;s
        name already says the number.
      </p>
      <div style={row}>
        <Chip size="2xs" tone="accent">2</Chip>
        <Chip size="2xs" tone="accent">12</Chip>
        <Chip size="2xs" tone="neutral">Shares Mon</Chip>
      </div>

      <h2 id="sizes" style={h2}>Sizes</h2>
      <div style={row}>
        <Chip size="2xs">2xs</Chip>
        <Chip size="xs">xs</Chip>
        <Chip>sm</Chip>
        <Chip size="md">md</Chip>
      </div>
    </DocPage>
  );
}
