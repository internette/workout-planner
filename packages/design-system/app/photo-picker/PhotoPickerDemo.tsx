'use client';
import { useEffect, useState } from 'react';
import { PhotoPicker } from '../../src/photo-picker';
import { Text } from '../../src/typography';

// A sample photo for the "with a photo" examples, so the page shows the filled state without asking for one.
const SAMPLE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#3A4160"/><rect x="10" y="6" width="5" height="54" fill="#9AA3BF"/><rect x="49" y="6" width="5" height="54" fill="#9AA3BF"/><rect x="10" y="6" width="44" height="5" fill="#9AA3BF"/><rect x="17" y="40" width="7" height="6" fill="#D63479"/><rect x="41" y="40" width="7" height="6" fill="#D63479"/></svg>',
  );

/** A working picker: pick a photo and it shows; Remove puts the panel back. */
export function PhotoPickerDemo({ start, size = 'sm', disabled, note }: { start?: 'sample'; size?: 'sm' | 'md' | 'lg'; disabled?: boolean; note?: string }) {
  const [photo, setPhoto] = useState<string | null>(start === 'sample' ? SAMPLE : null);
  useEffect(() => () => {
    if (photo?.startsWith('blob:')) URL.revokeObjectURL(photo);
  }, [photo]);
  return (
    <PhotoPicker
      title="Take a photo of the equipment"
      description="A machine, rack, bench or weights. Keep people out of the shot."
      photo={photo}
      photoAlt="Your photo of the equipment"
      size={size}
      disabled={disabled}
      note={note}
      onPick={(f) => setPhoto(URL.createObjectURL(f))}
      onRemove={() => setPhoto(null)}
    >
      <Text variant="subheading" as="p" style={{ margin: 0 }}>
        Cable machine
      </Text>
      <Text variant="small" tone="slate" as="p" style={{ margin: 0 }}>
        Dual pulleys, adjustable height
      </Text>
    </PhotoPicker>
  );
}
