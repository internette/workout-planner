import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { Exercise } from '@moonshot/core/types';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { Body, Micro } from '../ui/Type';

// The swap sheet, as the web's (live-workout spec, rules 31–33): "Swap Bench Press", "For today only. Same muscles: …",
// Search the Spellbook, up to five suggestions (or the matches) with what each needs and was lifted at last time, what
// the new one takes on, then Cancel or Swap it. "Scan another machine" (`scan`) sits under the search.

export interface SwapSheetView {
  title: string;
  note: string;
  listLabel: string;
  takes: string;
  empty: string;
  status: string;
  choices: { e: Exercise; line: string }[];
  pick: string;
}

export function SwapSheet({ v, q, setQ, setPick, onCancel, onSwap, scan }: { scan?: ReactNode; v: SwapSheetView; q: string; setQ: (q: string) => void; setPick: (name: string) => void; onCancel: () => void; onSwap: () => void }) {
  const t = useTheme();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.scrim }}>
        <View style={{ maxHeight: '90%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, boxShadow: t.elevation.overlay }}>
          <ScrollView contentContainerStyle={{ padding: t.space[6], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{v.title}</Text>
            <Body tone="muted" style={{ marginTop: t.space[1] }}>{v.note}</Body>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[4], minHeight: 48, borderRadius: t.radius.md, backgroundColor: t.colors.canvas, paddingHorizontal: t.space[3] }}>
              <TextInput
                accessibilityLabel="Search the Spellbook"
                placeholder="Search the Spellbook"
                placeholderTextColor={t.colors.muted}
                value={q}
                onChangeText={setQ}
                style={{ flex: 1, color: t.colors.ink, fontSize: t.text.lg, padding: 0 }}
              />
              {q ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQ('')} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Body tone="muted">✕</Body>
                </Pressable>
              ) : null}
            </View>
            <Body tone="muted" style={{ marginTop: t.space[1] }}>{v.status}</Body>
            {scan}
            <View style={{ marginTop: t.space[4] }}>
              {v.choices.length ? (
                <View accessibilityRole="radiogroup" accessibilityLabel={v.listLabel}>
                  <Micro style={{ color: t.colors.muted, marginBottom: t.space[2] }}>{v.listLabel}</Micro>
                  {v.choices.map((c) => {
                    const on = c.e.name === v.pick;
                    return (
                      <Pressable
                        key={c.e.name}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        onPress={() => setPick(c.e.name)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, paddingVertical: t.space[2], borderBottomWidth: 1, borderBottomColor: t.colors.line }}
                      >
                        <View style={{ width: 22, height: 22, borderRadius: t.radius.full, borderWidth: 2, borderColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                          {on ? <View style={{ width: 12, height: 12, borderRadius: t.radius.full, backgroundColor: t.colors.accent }} /> : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Body bold>{c.e.name}</Body>
                          {c.line ? <Body tone="muted">{c.line}</Body> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Body tone="muted">{v.empty}</Body>
              )}
            </View>
            {v.takes ? <Body tone="slate" style={{ marginTop: t.space[4] }}>{v.takes}</Body> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
              <Button variant="quiet" label="Cancel" onPress={onCancel} />
              <View style={{ flex: 1 }}>
                <Button label="Swap it" onPress={onSwap} disabled={!v.pick} />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
