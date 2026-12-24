'use client';

import { Card } from '../../src/card';
import { Chip } from '../../src/chip';
import { DumbbellSmall, Plus } from '../../src/icons';
import { Pressable } from '../../src/buttons';
import { ListRow } from '../../src/list-row';
import { ProgressBar } from '../../src/progress-bar';
import { Text } from '../../src/typography';
import { DocPage, h2, note } from '../docs';

const icon = <DumbbellSmall size={18} color="var(--color-accent)" />;
const col = { display: 'flex', flexDirection: 'column' as const, gap: 'var(--space-2)', maxWidth: 420 };

export default function ListRowPage() {
  return (
    <DocPage title="List row">
      <p style={{ ...note, marginTop: 8 }}>
        A row you press to open or add something. Import <code>ListRow</code> from{' '}
        <code>@moonshot/design-system/list-row</code>. Every row has the same look: an optional icon on a flat tile, a
        title, a muted line under it, and a chevron (or a plus, with <code>end=&quot;add&quot;</code>) at the end.
      </p>

      <h2 id="card-rows" style={h2}>Card rows</h2>
      <p style={note}>
        <code>variant=&quot;card&quot;</code> (the default) is a card of its own. Lists of them sit in a column 8px apart:
        saved workouts, a day&apos;s choices, the Spellbook&apos;s programs. <code>disabled</code> dims a row and drops its
        chevron.
      </p>
      <div style={col}>
        <ListRow icon={icon} title="Dead Hang" meta="3 × 30 sec" onClick={() => {}} />
        <ListRow icon={icon} title="Upper Push" meta="5 exercises · 45 min" end="add" onClick={() => {}} />
        <ListRow title="Legs and Glutes" meta="Already on this day" disabled />
      </div>

      <h2 id="plain-rows" style={h2}>Plain rows</h2>
      <p style={note}>
        <code>variant=&quot;plain&quot;</code> sits inside a shared card or sheet, at least 52px tall: a program&apos;s
        workouts, the Add a program picker.
      </p>
      <Card style={{ maxWidth: 420 }}>
        <Text variant="micro" tone="slate" as="div">Week 1</Text>
        <ListRow variant="plain" icon={icon} title="Legs and Glutes" meta="Mon · 6 exercises" onClick={() => {}} />
        <ListRow variant="plain" icon={icon} title="Upper Push" meta="Wed · 5 exercises" onClick={() => {}} />
        <ListRow variant="plain" icon={icon} title="Pull Day" meta="Fri · 4 exercises" expanded={false} onClick={() => {}} />
      </Card>

      <h2 id="workout-rows" style={h2}>Workout rows</h2>
      <p style={note}>
        Every list of workouts uses this one shape, on the Calendar, in the Spellbook and in the Chronicle: the icon at the
        top left (<code>align=&quot;top&quot;</code>), the kind of workout as the <code>eyebrow</code> (&quot;Lifting&quot;,
        &quot;Stretching&quot;), the name, one line of details, and how it stands as a word in <code>status</code>, a Chip at
        size xs (soft for Done, neutral for Partly done and Not done). Nothing at the end for one still to come.
      </p>
      <div style={col}>
        <ListRow align="top" icon={icon} eyebrow="Lifting" title="Legs and Glutes" meta="6 exercises · ~50 min" status={<Chip tone="neutral" size="xs">Not done</Chip>} onClick={() => {}} />
        <ListRow align="top" icon={icon} eyebrow="Stretching" title="Mobility Session" meta="3 exercises" status={<Chip tone="soft" size="xs">Done</Chip>} onClick={() => {}} />
        <ListRow align="top" icon={icon} eyebrow="Lifting" title="Pull Day" meta="4 exercises · ~50 min" end="none" onClick={() => {}} />
        <ListRow align="top" icon={icon} eyebrow="Lifting" title="Push Day" meta="4 exercises · ~50 min · Chest, Shoulders" onClick={() => {}} />
      </div>

      <h2 id="extras" style={h2}>Extras</h2>
      <p style={note}>
        <code>eyebrow</code> puts a small line above the title, in <code>eyebrowTone</code>. <code>tag</code> goes under
        the muted line. Children go under the row inside its card, such as a progress bar. <code>action</code> is a
        separate button beside the row, such as a round add; then the row opens and the button adds. <code>expanded</code> opens and closes something under the row in place, with a chevron that turns over.
      </p>
      <div style={col}>
        <ListRow icon={icon} eyebrow="Running · week 2 of 4" title="Beginner Lifting 2" meta="Started Nov 9" onClick={() => {}}>
          <ProgressBar value={45} track="tint" />
        </ListRow>
        <ListRow icon={icon} title="Splits" meta="4 weeks · 4 a week" tag={<Chip tone="soft" size="2xs">Running</Chip>} onClick={() => {}} />
        <Card>
          <ListRow
            variant="plain"
            title="Cable Hip Abduction"
            meta="3 × 12 each side"
            onClick={() => {}}
            action={
              <Pressable
                aria-label="Add Cable Hip Abduction"
                style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: 'var(--radius-full)' }}
              >
                <Plus color="var(--color-accent-deep)" size={16} />
              </Pressable>
            }
          />
        </Card>
      </div>
    </DocPage>
  );
}
