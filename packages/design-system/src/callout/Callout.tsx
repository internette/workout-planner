import type { CSSProperties, ReactNode } from 'react';

export interface CalloutProps {
  /** `success` for something that went through (a plan added, a workout scheduled); `warning` for something to check
   * before going on (a weight far off the plan); `danger` for something that didn't go through. */
  tone: 'success' | 'warning' | 'danger';
  /** A small icon before the message, drawn in the tone's color. */
  icon?: ReactNode;
  /** A button after the message: Dismiss, View day. */
  action?: ReactNode;
  /** `alert` for a failure that needs reading now; `status` for news. */
  role?: 'alert' | 'status';
  style?: CSSProperties;
  children: ReactNode;
}

// Success takes a border in the theme color: its tint is 1.06:1 against the page in light, so without one the strip
// barely shows. The border is 4.1:1 or more on the page in every theme.
const TONES = {
  success: { background: 'var(--color-accent-tint)', color: 'var(--color-accent-deep)', border: '1px solid var(--color-accent)' },
  // Gold deep on the gold tint is 5.6:1; the gold border keeps the strip visible on the page, as success's does.
  warning: { background: 'var(--color-gold-tint)', color: 'var(--color-gold-deep)', border: '1px solid var(--color-gold)' },
  danger: { background: 'var(--color-danger-tint)', color: 'var(--color-danger)' },
};

/** A tinted strip with a message: news after something happened, or a failure to act on. Import it from
 * @moonshot/design-system/callout. */
export function Callout({ tone, icon, action, role = 'status', style, children }: CalloutProps) {
  return (
    <div
      role={role}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 'var(--space-2) var(--space-3)',
        padding: 'var(--space-3) var(--space-4)',
        borderRadius: 'var(--radius-md)',
        fontSize: 'var(--text-base)',
        fontWeight: 'var(--font-weight-medium)',
        ...TONES[tone],
        ...style,
      }}
    >
      {icon ? <span style={{ display: 'flex', flex: 'none' }}>{icon}</span> : null}
      <div style={{ flex: '1 1 180px', minWidth: 0 }}>{children}</div>
      {action}
    </div>
  );
}
