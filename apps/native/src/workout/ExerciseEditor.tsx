import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import { exLine } from '@moonshot/core/helpers';
import { moveTo, putBack, takeOut, type TakenOut } from '@moonshot/core/editor/list';
import { addTo, areasOf, browsedText } from '@moonshot/core/editor/add';
import { lastTimeLine } from '@moonshot/core/session/setLog';
import type { Exercise, Model } from '@moonshot/core/types';
import { saveToSpellbook } from '../data/edit';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';
import { AddExerciseSheet } from './AddExerciseSheet';
import { EditExerciseSheet } from './EditExerciseSheet';
import { setPick } from './pick';

// The editor's exercises (workout editor spec, rules 7–20), shared by Edit and New workout: each exercise a card with
// its line, New when added here, ↑ and ↓ to move it and the pencil (its sheet); taking one out with Undo; + Add
// exercise (From Spellbook, Create new, From a photo, Browse the full Spellbook).

export function ExerciseEditor({
  model,
  list,
  onList,
  isNew,
  entryId,
  workoutName,
  todayIso,
  online,
  idToken,
  startPick,
  ticks,
}: {
  model: Model;
  list: Exercise[];
  onList: (next: Exercise[]) => void;
  /** Added in this editor, not yet saved. */
  isNew: (e: Exercise) => boolean;
  /** The session being edited, for the sheet's Last time; none for a new workout. */
  entryId: string | null;
  workoutName: string;
  todayIso: string;
  online: boolean;
  idToken: () => Promise<string | null>;
  /** The check-in's Swap in Edit: Add exercise opens at once with the coach's pick searched for. */
  startPick?: string | null;
  /** Edit on a session today or before (rule 41): each exercise's tick, part of the edit until Save. */
  ticks?: { done: string[]; onToggle: (name: string) => void };
}) {
  const t = useTheme();
  const router = useRouter();
  const [split, setSplit] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(!!startPick);
  // Only the first time Add exercise opens; after that it opens empty, as usual.
  const [pickQ, setPickQ] = useState(startPick ?? '');
  const [undo, setUndo] = useState<{ text: string; taken: TakenOut } | null>(null);
  // Back from "Browse the full Spellbook" with an exercise added: says so until dismissed.
  const [browsed, setBrowsed] = useState('');
  const listNow = useRef<Exercise[]>([]);
  listNow.current = list;
  const setList = onList;
  const say = (text: string) => text && AccessibilityInfo.announceForAccessibility(text);

  // "Browse the full Spellbook": the Spellbook picks for this workout, then comes back with the exercise in it.
  const browse = () => {
    setAdding(false);
    setPickQ('');
    setPick({
      title: workoutName,
      names: () => listNow.current.map((e) => e.name),
      areas: areasOf(listNow.current),
      onPick: (e) => {
        const before = listNow.current;
        const r = addTo(before, e);
        if (!r) return;
        setList(r.list);
        const text = browsedText(e.name, r.list.length - before.length);
        setBrowsed(text);
        say(text);
      },
    });
    router.push({ pathname: '/spellbook', params: { pick: '1' } });
  };
  const remove = (names: string[], text: string) => {
    const out = takeOut(list, names);
    setList(out.list);
    setOpen(null);
    setUndo({ text, taken: out.taken });
    say(text);
  };
  const move = (name: string, to: number) => {
    const m = moveTo(list, name, to);
    setList(m.list);
    say(m.announce);
  };

  return (
    <>
      {list.map((e, ix) => (
        <View
          key={e.name}
          style={{
            backgroundColor: t.colors.surface,
            borderRadius: t.radius.lg,
            boxShadow: t.elevation.hairline,
            padding: t.space[3],
            marginTop: t.space[3],
            flexDirection: 'row',
            alignItems: 'center',
            gap: t.space[2],
          }}
        >
          <View style={{ gap: 0 }}>
            <Arrow label={'Move ' + e.name + ' up, ' + (ix + 1) + ' of ' + list.length} glyph="↑" off={ix === 0} onPress={() => move(e.name, ix - 1)} />
            <Arrow
              label={'Move ' + e.name + ' down, ' + (ix + 1) + ' of ' + list.length}
              glyph="↓"
              off={ix === list.length - 1}
              onPress={() => move(e.name, ix + 1)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Body bold>{e.name}</Body>
            {isNew(e) ? <Body tone="accent">New</Body> : null}
            <Body tone="muted" style={{ marginTop: t.space[1] }}>
              {exLine(e, true)}
            </Body>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Change ' + e.name}
            onPress={() => setOpen(e.name)}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg }}>✎</Text>
          </Pressable>
          {ticks ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ticks.done.includes(e.name) }}
              accessibilityLabel={'Mark ' + e.name + ' done'}
              onPress={() => ticks.onToggle(e.name)}
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: t.radius.full,
                  borderWidth: 2,
                  borderColor: t.colors.accent,
                  backgroundColor: ticks.done.includes(e.name) ? t.colors.accent : t.colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {ticks.done.includes(e.name) ? <Text style={{ color: t.colors.surface, fontSize: t.text.base, fontWeight: t.weight.bold }}>✓</Text> : null}
              </View>
            </Pressable>
          ) : null}
        </View>
      ))}

      {browsed ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: t.space[2],
            marginTop: t.space[4],
            backgroundColor: t.colors.surface,
            borderColor: t.colors.accent,
            borderWidth: 1,
            borderRadius: t.radius.md,
            paddingLeft: t.space[3],
          }}
        >
          <Body style={{ flex: 1 }}>{browsed}</Body>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            onPress={() => setBrowsed('')}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <Body tone="muted">✕</Body>
          </Pressable>
        </View>
      ) : null}

      {/* Just taken out of the list: says so, with a way to put it back. */}
      {undo ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: t.space[2],
            marginTop: t.space[4],
            backgroundColor: t.colors.surface,
            borderColor: t.colors.accent,
            borderWidth: 1,
            borderRadius: t.radius.md,
            paddingLeft: t.space[3],
          }}
        >
          <Body style={{ flex: 1 }}>{undo.text}</Body>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setList(putBack(list, undo.taken));
              setUndo(null);
              say('Put back.');
            }}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[2] }}
          >
            <Body tone="accent" bold>
              Undo
            </Body>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            onPress={() => setUndo(null)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <Body tone="muted">✕</Body>
          </Pressable>
        </View>
      ) : null}

      <View style={{ marginTop: t.space[4] }}>
        <Button variant="outline" size="lg" label="+ Add exercise" a11y="Add exercise" onPress={() => setAdding(true)} />
      </View>
      {open ? (
        <EditExerciseSheet
          list={list}
          name={open}
          timeReady={!!model.holdReady}
          lastTime={lastTimeLine(model.entries, model.setLog, entryId || '', open, todayIso)}
          split={split[open]}
          onCancel={() => setOpen(null)}
          onSave={(next, sp) => {
            setList(next);
            if (sp !== undefined) setSplit({ ...split, [open]: sp });
            setOpen(null);
          }}
          onRemove={remove}
        />
      ) : null}
      {adding ? (
        <AddExerciseSheet
          model={model}
          list={list}
          timeReady={!!model.holdReady}
          workoutName={workoutName}
          online={online}
          idToken={idToken}
          onAdd={setList}
          onFresh={async (fresh) => !!(await saveToSpellbook(idToken, fresh, todayIso))}
          onBrowse={browse}
          onClose={() => {
            setAdding(false);
            setPickQ('');
          }}
          startQ={pickQ || undefined}
        />
      ) : null}
    </>
  );
}

function Arrow({ label, glyph, off, onPress }: { label: string; glyph: string; off: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={onPress}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}
    >
      <Text style={{ color: t.colors.slate, fontSize: t.text.lg }}>{glyph}</Text>
    </Pressable>
  );
}
