import { SegmentedBar } from '../../src/segmented-bar';
import { Card } from '../../src/card';
import { Text } from '../../src/typography';
import { DocPage, h2, note } from '../docs';

export const metadata = { title: 'Segmented bar — Design system' };

const split = [
  { name: 'Build', length: 3 },
  { name: 'Deload', length: 1 },
  { name: 'Peak', length: 4 },
];
const weeks = { one: 'week', other: 'weeks' };

export default function SegmentedBarPage() {
  return (
    <DocPage title="Segmented bar">
      <p style={{ ...note, marginTop: 8 }}>
        Parts of a whole as one bar, each as long as its length, so the shape reads at a glance: in the app, a
        program&apos;s blocks. Import it from <code>@moonshot/design-system/segmented-bar</code> and give it{' '}
        <code>segments</code>, each a <code>name</code> and a <code>length</code>, and a <code>unit</code> to say what
        the length counts (&ldquo;3 weeks&rdquo;).
      </p>

      <h2 id="segments" style={h2}>Segments</h2>
      <p style={note}>
        The segments are the accent at rising strength, so they read as one climb: the first{' '}
        <code>--color-accent-faint</code>, any between <code>--color-accent-half</code>, the last the accent itself.
        Each has a thin outline in <code>--color-accent-half</code> too, so the faintest still shows on the page. With more than one
        segment a key names them under the bar; one segment is a single bar with no key.
      </p>
      <Card pad="md">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <SegmentedBar segments={split} unit={weeks} />
          <SegmentedBar segments={[{ name: 'Base', length: 3 }, { name: 'Build', length: 3 }]} unit={weeks} />
          <SegmentedBar segments={[{ name: 'Block 1', length: 4 }]} unit={weeks} />
        </div>
      </Card>

      <h2 id="where-you-are" style={h2}>Where you are</h2>
      <p style={note}>
        Give <code>at</code>, in units from the start, to mark where you are, such as the week a program run is in: the Spellbook&apos;s Running
        list does, beside &ldquo;Build · week 2 of 3&rdquo;.
      </p>
      <Card pad="md">
        <Text variant="micro" tone="accent" as="div">Build · week 2 of 3</Text>
        <Text variant="subheading" as="div" style={{ marginBottom: 12 }}>3-day band split</Text>
        <SegmentedBar segments={split} unit={weeks} at={1.5} />
      </Card>

      <h2 id="accessibility" style={h2}>Accessibility</h2>
      <p style={note}>
        The bar is one image to a screen reader, named for its segments (&ldquo;Build, 3 weeks; Deload, 1 week; Peak, 4
        weeks&rdquo;); the key and the marker are hidden from it, since the page says where a run is in words. In forced
        colors the segments are drawn in the system highlight color with an outline.
      </p>
    </DocPage>
  );
}
