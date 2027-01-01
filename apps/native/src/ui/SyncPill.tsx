import { useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { usePlanContext } from '../data/PlanContext';
import { Button } from './Button';
import { Body } from './Type';
import { useTheme } from './theme';

// The web's SyncPill, on the phone (getting-in spec, rule 16; phone-app spec, rule 26): at the top of each screen,
// "Offline · 4 waiting" with no signal and "Saved" for a moment once it's all gone through. Pressing it says what's
// waiting and offers Try again (it also happens by itself). A save the database turned away is said under it, once.

function when(at: number) {
  const d = new Date(at);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${time}`;
}

export function SyncPill() {
  const t = useTheme();
  const { sync, problem, dismissProblem } = usePlanContext();
  const [open, setOpen] = useState(false);
  const pill = sync.pill;
  if (!pill && !problem) return null;
  const offline = pill && pill.tone === 'offline';
  const chip = pill ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1], paddingVertical: t.space[1], paddingHorizontal: t.space[2], borderRadius: t.radius.full, backgroundColor: offline ? t.colors.mist : t.colors.accentTint }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: offline ? t.colors.periwinkle : t.colors.accent }} />
      <Text style={{ fontSize: t.text.sm, fontWeight: t.weight.semibold, color: offline ? t.colors.slate : t.colors.accentDeep }}>{pill.text}</Text>
    </View>
  ) : null;
  return (
    <View style={{ gap: t.space[2], marginBottom: t.space[2] }}>
      {pill ? (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          {offline ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={pill.text + '. Show what’s waiting'}
              onPress={() => setOpen(true)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              {chip}
            </Pressable>
          ) : (
            <View accessibilityLiveRegion="polite" style={{ minHeight: 44, justifyContent: 'center' }}>
              {chip}
            </View>
          )}
        </View>
      ) : null}
      {problem ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], backgroundColor: t.colors.surface, borderColor: t.colors.outline, borderWidth: 1, borderRadius: t.radius.md, paddingLeft: t.space[3] }}>
          <Body style={{ flex: 1, paddingVertical: t.space[3] }}>{problem}</Body>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={dismissProblem} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}>
            <Body tone="muted">✕</Body>
          </Pressable>
        </View>
      ) : null}
      {open ? (
        <Modal visible transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: t.colors.scrim }} onPress={() => setOpen(false)} />
          <View style={{ backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, boxShadow: t.elevation.overlay }}>
            <ScrollView contentContainerStyle={{ padding: t.space[6], paddingBottom: t.space[7], gap: t.space[3] }}>
              <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.bold }}>
                No connection
              </Text>
              {sync.lines.length ? (
                <>
                  <Body>Saved on this device, and saved to your plan when you’re back online:</Body>
                  {sync.lines.map((l, i) => (
                    <Body key={i}>• {l}</Body>
                  ))}
                </>
              ) : (
                <Body>Workouts still work: sets, ticks, Finish and Chronicle entries are kept and saved when you’re back online.</Body>
              )}
              {sync.asOf ? <Body tone="muted">Your plan is as of {when(sync.asOf)}. Editing workouts and programs needs a connection.</Body> : null}
              <Button
                label="Try again"
                variant="outline"
                size="sm"
                onPress={() => {
                  setOpen(false);
                  AccessibilityInfo.announceForAccessibility('Trying again.');
                  sync.resync();
                }}
              />
            </ScrollView>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
