import { Button } from '../../src/buttons';
import { Card } from '../../src/card';
import { Chip } from '../../src/chip';
import { Row, Stack } from '../../src/layout';
import { Text } from '../../src/typography';
import { DocPage, h2, note } from '../docs';

export const metadata = { title: 'Row and Stack — Design system' };

// A box to show where each child sits.
const box: React.CSSProperties = { padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)', background: 'var(--color-accent-tint)' };

export default function LayoutPage() {
  return (
    <DocPage title="Row and Stack">
      <p style={{ ...note, marginTop: 8 }}>
        Two layout pieces for the flex boxes screens write over and over. <code>Row</code> puts its children side by side;{' '}
        <code>Stack</code> puts them one under another. The space between is a <code>gap</code> from the spacing scale (1 is
        4px, up to 7 at 28px), so it always lands on the 4px grid. Import both from <code>@moonshot/design-system/layout</code>.
      </p>

      <h2 id="row" style={h2}>Row</h2>
      <p style={note}>
        Children are centered across the row by default (<code>align</code>: start, center, end, baseline or stretch) and
        packed at the start (<code>justify</code>: start, center, end or between). <code>wrap</code> lets them move to a
        second line on a narrow phone.
      </p>
      <Card>
        <Stack gap={4}>
          <Row gap={2}>
            <span style={box}>gap 2</span>
            <span style={box}>8px apart</span>
            <span style={box}>centered</span>
          </Row>
          <Row justify="between">
            <Text variant="subheading">Pull-up: slow lowers</Text>
            <Chip tone="soft" size="xs">Almost</Chip>
          </Row>
          <Row gap={2} justify="end" wrap>
            <Button tone="neutral" variant="ghost" size="md">Not today</Button>
            <Button tone="primary" size="md">Move up</Button>
          </Row>
        </Stack>
      </Card>

      <h2 id="stack" style={h2}>Stack</h2>
      <p style={note}>
        Children fill the width by default (<code>align</code>: stretch, start, center or end). A list of rows is a{' '}
        <code>Stack as=&quot;ul&quot;</code> with <code>Row as=&quot;li&quot;</code> inside; neither draws bullets.
      </p>
      <Card>
        <Stack gap={2}>
          <span style={box}>gap 2</span>
          <span style={box}>8px under the one above</span>
          <span style={box}>full width</span>
        </Stack>
      </Card>

      <h2 id="when" style={h2}>When to use them</h2>
      <p style={note}>
        Use them wherever a screen would write <code>display: flex</code> with a gap by hand. Spacing that isn&apos;t a gap
        between siblings (a margin above a section, a card&apos;s padding) stays where it is. A grid with columns isn&apos;t
        a Row.
      </p>

      <h2 id="accessibility" style={h2}>Accessibility</h2>
      <p style={note}>
        They only lay things out: they add no role and read in the order they&apos;re written, which is also the order they
        show in. Pick <code>as</code> for what the group is (a <code>ul</code> for a list, a <code>section</code> with a
        label for a region), as you would for a plain element.
      </p>
    </DocPage>
  );
}
