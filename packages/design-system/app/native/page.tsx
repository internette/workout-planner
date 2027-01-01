import { nativeTheme, radius, space, text } from '../../src/native';
import { DocPage, h2, note } from '../docs';

export const metadata = { title: 'On the phone — Design system' };

const meta: React.CSSProperties = { fontSize: 'var(--text-sm)', color: 'var(--color-muted)', lineHeight: 'var(--leading-base)' };
const table: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-base)' };
const cell: React.CSSProperties = { textAlign: 'left', padding: 'var(--space-2) var(--space-3) var(--space-2) 0', borderBottom: '1px solid var(--color-line)' };
const block: React.CSSProperties = {
  background: 'var(--color-surface)',
  borderRadius: 'var(--radius-lg)',
  boxShadow: 'var(--elevation-raised)',
  padding: 'var(--space-5)',
  fontSize: 'var(--text-sm)',
  overflowX: 'auto',
};

const light = nativeTheme('light', 'pink');
const dark = nativeTheme('dark', 'pink');
const shown = ['accent', 'accentTint', 'ink', 'slate', 'canvas', 'surface', 'line', 'scrim'] as const;

export default function NativePage() {
  return (
    <DocPage title="On the phone">
      <p style={{ ...note, marginTop: 8 }}>
        The phone app can’t read CSS variables, so it gets the same tokens as numbers and plain colors, worked out from the
        tokens on the other pages. Change a token once, in its own file, and the web and the phone both follow. There are no
        other sizes on the phone either: use the nearest step.
      </p>

      <h2 id="use" style={h2}>How to use it</h2>
      <p style={note}>One call gives everything for a theme and color, as the person picked them in Settings.</p>
      <pre style={block}>
        <code>{`import { nativeTheme } from '@moonshot/design-system/native';

const t = nativeTheme('light', 'pink');
// t.colors.accent, t.space[4], t.radius.lg, t.text.lg,
// t.weight.bold, t.lineHeight(t.text.lg), t.elevation.raised`}</code>
      </pre>

      <h2 id="numbers" style={h2}>Numbers</h2>
      <p style={note}>Spacing, radii and the type scale, in px.</p>
      <table style={table}>
        <thead>
          <tr>
            <th style={cell}>Token</th>
            <th style={cell}>Steps</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={cell}>space</td>
            <td style={cell}>{Object.entries(space).map(([k, v]) => `${k}: ${v}`).join(' · ')}</td>
          </tr>
          <tr>
            <td style={cell}>radius</td>
            <td style={cell}>{Object.entries(radius).map(([k, v]) => `${k}: ${v}`).join(' · ')}</td>
          </tr>
          <tr>
            <td style={cell}>text</td>
            <td style={cell}>{Object.entries(text).map(([k, v]) => `${k}: ${v}`).join(' · ')}</td>
          </tr>
        </tbody>
      </table>

      <h2 id="colors" style={h2}>Colors</h2>
      <p style={note}>A few of them in pink, light and dark. See-through colors come out as rgba, the same as the web’s color-mix.</p>
      <table style={table}>
        <thead>
          <tr>
            <th style={cell}>Name</th>
            <th style={cell}>Light</th>
            <th style={cell}>Dark</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((name) => (
            <tr key={name}>
              <td style={cell}>{name}</td>
              <td style={{ ...cell, ...meta }}>{light.colors[name]}</td>
              <td style={{ ...cell, ...meta }}>{dark.colors[name]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DocPage>
  );
}
