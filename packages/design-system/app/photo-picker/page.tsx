import { DocPage, h2, note } from '../docs';
import { PhotoPickerDemo } from './PhotoPickerDemo';

export const metadata = { title: 'Photo picker — Design system' };

const frame: React.CSSProperties = { background: 'var(--color-canvas)', borderRadius: 'var(--radius-lg)', padding: 16, boxShadow: 'inset 0 0 0 1px var(--color-line)' };
const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 };

export default function PhotoPickerPage() {
  return (
    <DocPage title="Photo picker">
      <p style={{ ...note, marginTop: 8 }}>
        Take a photo with the camera or choose one from the library, then show it with a way to take another. Import it
        from <code>@moonshot/design-system/photo-picker</code>. It hands back the file; shrinking it and sending it
        anywhere is up to the screen. Used for photographing equipment in Add exercise; a Chronicle photo could use it
        too.
      </p>

      <h2 id="before" style={h2}>Before a photo</h2>
      <p style={note}>
        A dashed panel in the accent tint with a camera medallion, a <code>title</code>, a <code>description</code> of
        what to photograph, then Take photo and Choose from photos. With <code>disabled</code>, both buttons are off and{' '}
        <code>note</code> says why, in plain words.
      </p>
      <div style={grid}>
        <div style={frame}>
          <PhotoPickerDemo />
        </div>
        <div style={frame}>
          <PhotoPickerDemo disabled note="Needs a connection." />
        </div>
      </div>

      <h2 id="after" style={h2}>With a photo</h2>
      <p style={note}>
        Pass the photo&apos;s URL as <code>photo</code> and the panel becomes the photo, with whatever you put in{' '}
        <code>children</code> beside it, then Take another and (with <code>onRemove</code>) Remove. <code>size</code>{' '}
        sm (64px) and md (96px) sit beside the text; lg fills the width with the text below. Give <code>photoAlt</code>{' '}
        so screen readers know what it shows.
      </p>
      <div style={grid}>
        <div style={frame}>
          <PhotoPickerDemo start="sample" />
        </div>
        <div style={frame}>
          <PhotoPickerDemo start="sample" size="md" />
        </div>
        <div style={frame}>
          <PhotoPickerDemo start="sample" size="lg" />
        </div>
      </div>

      <h2 id="behaviour" style={h2}>Behaviour</h2>
      <p style={note}>
        Take photo opens the back camera on a phone, including from the home-screen app; on a computer it opens the file
        picker. Choose from photos always opens the library. The file inputs are hidden; people use the buttons, which
        are 44px tall and reachable by keyboard. Picking the same photo twice still calls <code>onPick</code>. The
        photo is never stored by the picker.
      </p>
    </DocPage>
  );
}
