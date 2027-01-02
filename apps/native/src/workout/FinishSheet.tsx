import { useState, type ReactNode } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { digitsOnly, numericOnly, rollMinutes, toMinutes } from '@moonshot/core/helpers';
import { correctWords, tookLine, type LiftRecap } from '@moonshot/core/session/finish';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { Body, Micro, Subheading } from '../ui/Type';

// The Finish sheet, as the web's (live-workout spec, rules 36–38): "Workout done", what was done (Time, Sets, Lifted),
// each new best by name, and the time in one line with Change. Keep going closes it; Save records the workout.

export interface FinishDraft {
  hrs: string;
  mins: string;
  editTime: boolean;
  wasRunning: boolean;
  /** A ride's or run's distance (miles) and climb (feet), its time always open to change (live-workout rule 41). */
  ride?: { dist: string; elev: string };
}

export function FinishSheet({
  open,
  draft,
  setDraft,
  recap,
  note,
  error,
  busy,
  onKeepGoing,
  onSave,
  cancelLabel = 'Keep going',
  extra,
  correcting,
  onUnfinish,
}: {
  open: boolean;
  draft: FinishDraft;
  setDraft: (d: FinishDraft) => void;
  recap: LiftRecap | null;
  note: string;
  error: string;
  busy: boolean;
  onKeepGoing: () => void;
  onSave: () => void;
  /** "Cancel" after I did it, which takes the sets back off (live-workout rule 44). */
  cancelLabel?: string;
  /** Under what was done: Readiness's news, with Move up (progress spec, rule 23). */
  extra?: ReactNode;
  /** Correcting a time already recorded (live-workout rule 39): "Change your time", its hours and minutes open, Cancel
   * and Save, and no recap. */
  correcting?: boolean;
  /** Mark not done, beside Cancel when correcting a lift finished with exercises left unticked. */
  onUnfinish?: () => void;
}) {
  const t = useTheme();
  const minutes = toMinutes(draft.hrs, draft.mins);
  const ride = draft.ride;
  const editing = !!ride || draft.editTime || minutes <= 0 || !!correcting;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onKeepGoing}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.scrim }}>
        <View style={{ backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, padding: t.space[6], paddingBottom: t.space[7], boxShadow: t.elevation.overlay }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
            {correcting ? correctWords.title : 'Workout done'}
          </Text>
          {correcting ? <Body tone="muted" style={{ marginTop: t.space[2] }}>{correctWords.note}</Body> : note ? <Body tone="muted" style={{ marginTop: t.space[2] }}>{note}</Body> : null}
          {!correcting && recap && recap.stats.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[6], marginTop: t.space[4] }}>
              {recap.stats.map((s) => (
                <View key={s.label}>
                  <Micro style={{ color: t.colors.muted }}>{s.label}</Micro>
                  <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, fontVariant: ['tabular-nums'] }}>{s.value}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {!correcting && recap && recap.best ? (
            <View style={{ marginTop: t.space[4], backgroundColor: t.colors.accentTint, borderColor: t.colors.accent, borderWidth: 1, borderRadius: t.radius.md, padding: t.space[3] }}>
              <Subheading style={{ color: t.colors.accentDeep }}>✦ {recap.best}</Subheading>
              {recap.bests.map((b) => (
                <View key={b.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[3], marginTop: t.space[1] }}>
                  <Body style={{ flex: 1 }}>{b.name}</Body>
                  <Body>{b.value}</Body>
                </View>
              ))}
            </View>
          ) : null}
          {correcting ? null : extra}
          {ride ? (
            <View style={{ marginTop: t.space[4] }}>
              <Field label="Distance" note="(miles)" decimal value={ride.dist} onChange={(dist) => setDraft({ ...draft, ride: { ...ride, dist: numericOnly(dist) } })} />
            </View>
          ) : null}
          {editing ? (
            <View style={{ flexDirection: 'row', gap: t.space[3], marginTop: t.space[4] }}>
              <Field label="Hours" value={draft.hrs} onChange={(hrs) => setDraft({ ...draft, hrs: digitsOnly(hrs).slice(0, 2) })} />
              <Field
                label="Minutes"
                value={draft.mins}
                onChange={(mins) => setDraft({ ...draft, mins: digitsOnly(mins).slice(0, 2) })}
                onBlur={() => {
                  const r = rollMinutes(draft.hrs, draft.mins);
                  if (r) setDraft({ ...draft, ...r });
                }}
              />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3], marginTop: t.space[4], paddingTop: t.space[2], borderTopWidth: 1, borderTopColor: t.colors.line }}>
              <Body tone="slate">{tookLine(minutes)}</Body>
              <Pressable accessibilityRole="button" accessibilityLabel={'Change the time. ' + tookLine(minutes)} onPress={() => setDraft({ ...draft, editTime: true })} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}>
                <Body tone="accent" bold>Change</Body>
              </Pressable>
            </View>
          )}
          {ride ? (
            <View style={{ marginTop: t.space[4] }}>
              <Field label="Elevation" note="(feet)" value={ride.elev} onChange={(elev) => setDraft({ ...draft, ride: { ...ride, elev: digitsOnly(elev).slice(0, 6) } })} />
            </View>
          ) : null}
          {error ? <Body tone="accent" style={{ marginTop: t.space[3] }}>{error}</Body> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
            {correcting && onUnfinish ? <Button variant="quiet" label="Mark not done" onPress={onUnfinish} /> : null}
            <Button variant="quiet" label={correcting ? correctWords.cancel : cancelLabel} onPress={onKeepGoing} />
            <View style={{ flex: 1 }}>
              <Button label="Save" onPress={onSave} busy={busy} disabled={minutes <= 0 || busy} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** A number field with its label (and a note beside it, such as "(miles)"), as the web's TextField: a placeholder, and a
 * hint under it. */
export function Field({
  label,
  note,
  decimal,
  value,
  onChange,
  onBlur,
  placeholder,
  hint,
}: {
  label: string;
  note?: string;
  decimal?: boolean;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  hint?: string;
}) {
  const t = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Body tone="slate" bold>
        {label}
        {note ? <Text style={{ fontWeight: t.weight.regular, color: t.colors.muted }}>{' ' + note}</Text> : null}
      </Body>
      <TextInput
        accessibilityLabel={label + (note ? ' ' + note : '')}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        value={value}
        onChangeText={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        placeholderTextColor={t.colors.muted}
        style={{ marginTop: t.space[1], minHeight: 48, borderWidth: 1, borderColor: t.colors.outline, borderRadius: t.radius.md, paddingHorizontal: t.space[3], color: t.colors.ink, fontSize: t.text.lg }}
      />
      {hint ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: t.space[1] }}>{hint}</Text> : null}
    </View>
  );
}
