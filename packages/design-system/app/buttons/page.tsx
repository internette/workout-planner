import { Button, IconButton, Pressable } from '../../src/buttons';
import { ChevronDown, ChevronLeft, ChevronRight, Close, Info, Pencil, Plus } from '../../src/icons';
import { DocPage, h2, note } from '../docs';
import { ButtonTypes } from './ButtonTypes';

export const metadata = { title: 'Buttons — Design system' };

const row: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 14,
  padding: '18px 20px',
  background: 'var(--color-surface)',
  borderRadius: 'var(--radius-lg)',
};
const label: React.CSSProperties = { width: 90, fontSize: 'var(--text-sm)', color: 'var(--color-muted)' };
const h3: React.CSSProperties = { margin: '24px 0 6px', fontSize: 'var(--text-lg)' };
const stack: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10 };


export default function ButtonsPage() {
  return (
    <DocPage title="Buttons">
      <p style={{ ...note, marginTop: 8 }}>
        <code>Button</code> for actions with a text label, <code>IconButton</code> for icon-only controls, and <code>Button variant=&quot;link&quot;</code> for an action written as text.
        Both come from <code>@moonshot/design-system/buttons</code>. Hover over any of them to see the hover state. <code>tone</code> picks the color, <code>variant</code> how it is drawn (solid, ghost or link), and <code>type</code> is the native one (submit, reset).
      </p>

      <h2 id="hierarchy" style={h2}>Hierarchy</h2>
      <p style={note}>
        Three levels. One <strong>primary</strong> (solid) per screen or dialog, for its main action. Every other
        action is <strong>secondary</strong> (outlined: a theme-color line on white), including adding something: an
        outlined button with a plus. A <strong>link</strong> only inside a line of text, a list row or a notice; there is
        no pink text button. Grey <strong>neutral ghost</strong> stays for quiet actions such as Cancel, Not now and Skip in a row of buttons; a quiet action alone under one full-width main button is a grey link instead (&ldquo;Start over&rdquo; under Continue).
        Red: <strong>danger</strong> solid only for the final yes in an &ldquo;are you sure?&rdquo; dialog, danger ghost
        for a destructive action anywhere else. Something that opens a list or a page is a list row with a chevron, not a
        button.
      </p>
      <p style={note}>
        <strong>No light pink on light pink.</strong> A light pink (accent tint) fill never sits on a light pink
        background: the page, a tinted card or a notice. That&apos;s why secondary is white with an outline, and why a
        hovered or pressed button takes the grey wash rather than the tint. On the page:
      </p>
      <div style={{ ...row, background: 'var(--color-canvas)' }}>
        <Button tone="secondary" size="sm">
          <Pencil size={16} color="var(--color-accent-deep)" />
          Edit
        </Button>
        <Button tone="secondary" size="md">
          <Plus size={16} color="var(--color-accent-deep)" />
          Add workout
        </Button>
      </div>
      <div style={row}>
        <Button tone="secondary" size="lg">
          Edit workout
        </Button>
        <Button tone="primary" size="lg">
          Finish workout &amp; log it
        </Button>
        <Button tone="neutral" variant="ghost" size="lg">
          Cancel
        </Button>
        <Button tone="danger" variant="ghost" size="md">
          Delete workout
        </Button>
      </div>

      <h2 id="types" style={h2}>Tones</h2>
      <p style={note}>
        <code>tone</code> picks the color and role; <code>variant=&quot;ghost&quot;</code> drops the fill. Pick one to see it at each
        size: xs, sm, md, lg.
      </p>
      <ButtonTypes rowStyle={row} />

      <h2 id="with-an-icon" style={h2}>With an icon</h2>
      <p style={note}>Icons sit before the label; the gap adjusts to the size.</p>
      <div style={row}>
        <Button tone="secondary" size="sm">
          <Plus size={16} color="var(--color-accent-deep)" />
          Add workout
        </Button>
        <Button tone="secondary" size="lg">
          <Pencil size={17} color="var(--color-accent-deep)" />
          Edit workout
        </Button>
        <Button tone="secondary" size="md">
          <Plus size={17} color="var(--color-accent-deep)" />
          Add exercise
        </Button>
      </div>

      <h2 id="glow-and-full-width" style={h2}>Glow and full width</h2>
      <div style={{ ...row, flexDirection: 'column', alignItems: 'stretch' }}>
        <div>
          <Button tone="primary" size="lg" glow>
            Add workout
          </Button>
        </div>
        <Button tone="primary" size="lg" fullWidth>
          Finish workout &amp; log it
        </Button>
        <Button tone="secondary" size="lg" fullWidth>
          <Plus size={17} color="var(--color-accent-deep)" />
          Add exercise
        </Button>
      </div>

      <h2 id="link" style={h2}>Link</h2>
      <p style={note}>
        <code>variant=&quot;link&quot;</code> draws just the text, with no padding and no fill, underlined on hover and keyboard focus. Use
        it for an action inside a sentence, or a quiet one that shouldn&apos;t look like a button, like &ldquo;+ 2
        more&rdquo; under a list. The tap area is still 44px. The color comes from <code>tone</code>: primary (and
        secondary) take the deep accent, neutral the muted grey in a lighter weight, danger red. <code>size</code> sets
        the text size.
      </p>
      <div style={{ ...row, flexDirection: 'column', alignItems: 'flex-start', gap: 18 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--text-base)', color: 'var(--color-muted)' }}>
          First time here?
          <Button tone="primary" variant="link" size="sm">
            Get started
          </Button>
        </span>
        <Button tone="neutral" variant="link" size="sm">
          + 2 more
          <ChevronDown size={15} strokeWidth={2.2} />
        </Button>
        <Button tone="danger" variant="link" size="sm">
          Remove from this week
        </Button>
      </div>

      <h2 id="disabled" style={h2}>Disabled</h2>
      <div style={row}>
        <Button tone="primary" disabled>
          Save workout
        </Button>
        <Button tone="danger" disabled>
          Delete
        </Button>
        <Button tone="neutral" variant="ghost" disabled>
          Cancel
        </Button>
      </div>

      <h2 id="icon-buttons" style={h2}>Icon buttons</h2>
      <p style={note}>
        <code>IconButton</code> is an icon with no text. <code>label</code> is required: it is the button&apos;s name
        for screen readers (pass <code>title</code> as well for a tooltip). The icon inside sets its own color and
        size, usually muted. It has no fill until it is hovered or has keyboard focus, when it takes a grey wash. Its
        tap area is 44px at every size.
      </p>

      <h3 style={h3}>Sizes</h3>
      <div style={stack}>
        {(
          [
            ['xs', 24, 'Inside a field: clearing a search', <IconButton key="x" label="Clear search" size="xs"><Close size={14} strokeWidth={2.2} color="var(--color-muted)" /></IconButton>],
            ['md', 36, 'The default: previous and next, closing a dialog, removing an exercise, dismissing a notice', <span key="x" style={{ display: 'flex', gap: 6 }}><IconButton label="Previous week" size="md"><ChevronLeft size={17} strokeWidth={2.2} color="var(--color-slate)" /></IconButton><IconButton label="Next week" size="md"><ChevronRight size={17} strokeWidth={2.2} color="var(--color-slate)" /></IconButton></span>],
            ['lg', 44, 'A row’s main action: adding an exercise from the list', <IconButton key="x" label="Add Back Squat to workout" size="lg" style={{ background: 'var(--color-surface)', boxShadow: 'inset 0 0 0 1px var(--color-line)' }}><Plus size={18} strokeWidth={2.4} color="var(--color-accent-deep)" /></IconButton>],
          ] as const
        ).map(([size, px, use, example]) => (
          <div key={size} style={row}>
            <span style={label}>
              <code>{size}</code> · {px}px
            </span>
            <span style={{ width: 96, display: 'flex' }}>{example}</span>
            <span style={{ flex: '1 1 200px', fontSize: 'var(--text-base)', color: 'var(--color-slate)' }}>{use}</span>
          </div>
        ))}
      </div>

      <h3 style={h3}>Circle</h3>
      <p style={note}>
        <code>circle</code> rounds the hover wash, for a round icon such as the info button beside the XP bar.
      </p>
      <div style={row}>
        <IconButton label="How XP works" size="md" circle>
          <Info size={16} color="var(--color-muted)" />
        </IconButton>
      </div>

      <h2 id="pressable" style={h2}>Pressable</h2>
      <p style={note}>
        A button that looks like whatever is inside it: a row of a list card, a name that opens something, a pill. It
        resets the native look, keeps the text and font around it, and lays a wash over itself on hover and keyboard
        focus, above its own background. <code>wash=&quot;accent&quot;</code> gives it the accent tint instead, for a row
        that opens something of the person&apos;s own; <code>hit</code> gives one drawn under 44px its tap area.
      </p>
      <div style={row}>
        <Pressable style={{ padding: '8px 14px', borderRadius: 'var(--radius-md)', fontWeight: 600 }}>A quiet action</Pressable>
        <Pressable wash="accent" style={{ padding: '8px 14px', borderRadius: 'var(--radius-md)', background: 'var(--color-canvas)', fontWeight: 600 }}>
          A row on canvas
        </Pressable>
      </div>
    </DocPage>
  );
}
