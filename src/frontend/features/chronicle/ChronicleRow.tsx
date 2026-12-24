import { ListRow } from '@moonshot/design-system/list-row';
import { MoodFace } from '@moonshot/design-system/icons';
import { kindOf, kindWords } from '@/frontend/components/KindTag';
import { entryEyebrow } from '@/frontend/components/workoutRow';

/** An entry in the Chronicle’s list, drawn as every workout row is (chronicle rule 10), with its mood's face as the
 * icon: the kind and day, the session, and the start of its note. Opening it reads it; deleting it is done there. */
export function ChronicleRow({ entry }: { entry: any }) {
  return (
    <ListRow
      align="top"
      leading={
        <span className="fc-keep" style={{ width: '40px', height: '40px', flex: 'none', borderRadius: 'var(--radius-full)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: entry?.faceBg }}>
          {entry?.mood ? <MoodFace mood={entry.mood} size={24} /> : null}
        </span>
      }
      eyebrow={entryEyebrow(kindWords(kindOf(entry)), entry?.date)}
      eyebrowTone="muted"
      title={entry?.name}
      meta={
        entry?.note ? (
          // One line; a longer note ends in "…", and reads in full on the entry.
          <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.note}</span>
        ) : undefined
      }
      aria-label={entry?.aria}
      onClick={entry?.open}
    />
  );
}
