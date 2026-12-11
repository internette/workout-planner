import type { CSSProperties, ReactNode } from 'react';
import styles from './callout.module.css';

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

/** A tinted strip with a message: news after something happened, or a failure to act on. Import it from
 * @moonshot/design-system/callout. */
export function Callout({ tone, icon, action, role = 'status', style, children }: CalloutProps) {
  return (
    <div role={role} className={`${styles.callout} ${styles[tone]}`} style={style}>
      {icon ? <span className={styles.icon}>{icon}</span> : null}
      <div className={styles.message}>{children}</div>
      {action}
    </div>
  );
}
