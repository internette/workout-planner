'use client';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { Button } from '../buttons';
import { Camera } from '../icons';
import { Text } from '../typography';
import { cx } from '../utils/cx';
import styles from './photo-picker.module.css';

export interface PhotoPickerProps {
  /** Called with the photo the person took or chose. */
  onPick: (file: File) => void;
  /** The chosen photo's URL (from URL.createObjectURL) to show in place of the panel. Leave it out until there is one. */
  photo?: string | null;
  /** Describes the photo for screen readers once it's shown, such as "Your photo of the equipment". */
  photoAlt?: string;
  /** Takes the photo away again. With it, a Remove button shows beside the photo. */
  onRemove?: () => void;
  /** Shown beside the photo, such as what was found in it. */
  children?: ReactNode;
  /** The panel's heading before there's a photo. */
  title: ReactNode;
  /** What to take a photo of, in a sentence. */
  description?: ReactNode;
  /** The button that opens the camera. On a computer it opens the file picker. */
  takeLabel?: string;
  /** The button that opens the photo library. */
  chooseLabel?: string;
  /** Turns both buttons off, with `note` saying why (no connection, nothing left today). */
  disabled?: boolean;
  /** A line under the buttons: why they're off, or a hint. */
  note?: ReactNode;
  /** How big the photo is once chosen: sm (64px) and md (96px) sit beside `children`; lg fills the width. */
  size?: 'sm' | 'md' | 'lg';
  style?: CSSProperties;
  className?: string;
}

/** Take a photo with the camera or choose one from the library, then show it with a way to take another. */
export function PhotoPicker({
  onPick,
  photo,
  photoAlt = 'Your photo',
  onRemove,
  children,
  title,
  description,
  takeLabel = 'Take photo',
  chooseLabel = 'Choose from photos',
  disabled,
  note,
  size = 'sm',
  style,
  className,
}: PhotoPickerProps) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const picked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Cleared so the same photo can be picked twice in a row.
    e.target.value = '';
    if (file) onPick(file);
  };
  const inputs = (
    <>
      <input ref={camera} className={styles.input} type="file" accept="image/*" capture="environment" onChange={picked} tabIndex={-1} aria-hidden="true" />
      <input ref={library} className={styles.input} type="file" accept="image/*" onChange={picked} tabIndex={-1} aria-hidden="true" />
    </>
  );

  if (photo) {
    return (
      <div className={cx(styles.filled, styles[size], className)} style={style}>
        {inputs}
        {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, not something next/image can optimise */}
        <img className={styles.photo} src={photo} alt={photoAlt} />
        <div className={styles.side}>
          {children}
          <div className={styles.row}>
            <Button tone="primary" variant="ghost" size="sm" disabled={disabled} onClick={() => camera.current?.click()}>
              Take another
            </Button>
            {onRemove ? (
              <Button tone="neutral" variant="ghost" size="sm" onClick={onRemove}>
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cx(styles.empty, className)} style={style}>
      {inputs}
      <div className={styles.medallion} aria-hidden="true">
        <Camera size={26} color="var(--color-accent-deep)" />
      </div>
      <Text variant="subheading" as="h3" className={styles.title}>
        {title}
      </Text>
      {description ? (
        <Text variant="body" tone="slate" as="p" className={styles.description}>
          {description}
        </Text>
      ) : null}
      <div className={styles.actions}>
        <Button tone="primary" size="md" fullWidth disabled={disabled} onClick={() => camera.current?.click()}>
          <Camera size={18} color="currentColor" />
          {takeLabel}
        </Button>
        <Button tone="secondary" size="md" fullWidth disabled={disabled} onClick={() => library.current?.click()}>
          {chooseLabel}
        </Button>
      </div>
      {note ? (
        <Text variant="small" tone="slate" as="p" className={styles.note}>
          {note}
        </Text>
      ) : null}
    </div>
  );
}
