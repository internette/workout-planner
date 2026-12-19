import { Card } from '../../src/card';
import { Checklist, ChecklistMark, type ChecklistItem } from '../../src/checklist';
import { Chip } from '../../src/chip';
import { ProgressBar } from '../../src/progress-bar';
import { Pips } from '../../src/status-dot';
import { Text } from '../../src/typography';
import { DocPage, h2, note } from '../docs';

export const metadata = { title: 'Checklist — Design system' };

const SIGNS: ChecklistItem[] = [
  { id: 'scap', state: 'met', title: 'Scapular Pull-Up 3 × 8, twice in 2 weeks', detail: 'Dec 11 and Dec 16', note: 'From your logs' },
  { id: 'time', state: 'met', title: '3 weeks on scapular pull-ups', detail: 'Since Nov 24', note: 'Time' },
  { id: 'hollow', state: 'part', title: 'Hollow Body Hold 3 × 30 sec, twice in 2 weeks', detail: 'Best 22 sec (Dec 16). 8 sec to go.', note: 'From your logs' },
  { id: 'wall', state: 'open', title: 'Wall sit, 90 sec', detail: 'Not asked yet', note: 'Quick check' },
];

const TRIAL: ChecklistItem[] = [
  { id: 'hang', state: 'met', title: 'Longest dead hang', detail: '58 sec · needed 45', note: 'Passed' },
  { id: 'hollow', state: 'part', title: 'Hollow body hold', detail: '26 sec · needed 30', note: 'Not yet' },
];

const row: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18 };
const item: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8 };

export default function ChecklistPage() {
  return (
    <DocPage title="Checklist">
      <p style={{ ...note, marginTop: 8 }}>
        A read-only list of things to meet: a mark, what each asks for, where you are on it under that, and a short note at
        the end. Import <code>Checklist</code> and <code>ChecklistMark</code> from <code>@moonshot/design-system/checklist</code>.
        Readiness uses it for a check&apos;s signs, a Trial for its results, and a path for &ldquo;Build these first&rdquo;.
      </p>

      <h2 id="marks" style={h2}>Marks</h2>
      <p style={note}>
        Each state has a shape of its own, not only a color: <strong>met</strong> is a filled accent circle with a tick,{' '}
        <strong>part</strong> (started, not there yet) a ring half filled, and <strong>open</strong> (not yet) an empty
        ring.
      </p>
      <Card>
        <div style={row}>
          {(['met', 'part', 'open'] as const).map((s) => (
            <span key={s} style={item}>
              <ChecklistMark state={s} />
              <Text variant="body" tone="muted">{s === 'met' ? 'Met' : s === 'part' ? 'Started' : 'Not yet'}</Text>
            </span>
          ))}
        </div>
      </Card>

      <h2 id="plain" style={h2}>In a card</h2>
      <p style={note}>
        <code>plain</code> (the default) splits the rows with hairlines. The note says where a sign comes from.
      </p>
      <Card>
        <Checklist items={SIGNS} aria-label="Signs for slow lowers" />
      </Card>

      <h2 id="compact" style={h2}>Compact</h2>
      <p style={note}>
        <code>compact</code> drops the hairlines and tightens the rows, for a short list on a sheet: a Trial&apos;s results.
      </p>
      <Card>
        <Checklist items={TRIAL} variant="compact" aria-label="Trial results" />
      </Card>

      <h2 id="readiness" style={h2}>A readiness check</h2>
      <p style={note}>
        A check on Progress is built from pieces already here: a status <code>Chip</code> (accent for Ready, soft for Almost,
        neutral for Not yet), <code>Pips</code> for the signs met, and a <code>ProgressBar</code> for a dated check. The
        checklist shows its signs once it&apos;s opened.
      </p>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text variant="subheading">Pull-up: slow lowers</Text>
          <Chip tone="soft" size="xs">Almost</Chip>
        </div>
        <Text variant="body" tone="muted" as="p" style={{ margin: '4px 0 8px' }}>One sign to go: Hollow Body Hold 3 × 30 sec.</Text>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pips pips={[true, true, false]} />
          <Text variant="small" tone="muted">2 of 3 signs</Text>
        </div>
      </Card>
      <Card style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text variant="subheading">Ski season</Text>
          <Chip tone="accent" size="xs">On track</Chip>
        </div>
        <Text variant="body" tone="muted" as="p" style={{ margin: '4px 0 8px' }}>Jan 10 · 3 weeks to go</Text>
        <ProgressBar value={50} track="tint" />
      </Card>

      <h2 id="accessibility" style={h2}>Accessibility</h2>
      <p style={note}>
        It&apos;s a list, read in order. The marks are hidden from screen readers; each row starts with its state in words
        (&ldquo;Done&rdquo;, &ldquo;Started&rdquo;, &ldquo;Not yet&rdquo;) for them instead. The filled mark is the accent
        (3:1 or more as a UI shape on white and the page); the empty ring is the outline color. Rows aren&apos;t buttons; put
        anything to press beside the list.
      </p>
    </DocPage>
  );
}
