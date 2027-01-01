import { useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { addable, addRow, addTo, areasOf, pickList } from '@moonshot/core/editor/add';
import type { Exercise, Model } from '@moonshot/core/types';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';

// Add exercise's From Spellbook, as the web's (workout editor spec, rule 18): narrowed to the workout's target areas
// ("Showing exercises for Chest and Arms." with Show everything), searchable, and open for several adds in a row. Each
// row's + adds it (both sides for one done a side at a time), and it leaves the list.

export function AddExerciseSheet({ model, list, onAdd, onClose }: { model: Model; list: Exercise[]; onAdd: (list: Exercise[]) => void; onClose: () => void }) {
  const t = useTheme();
  // Narrowed to the areas the workout had when the list opened, so adding one doesn't shrink the list under you.
  const [areas] = useState(() => areasOf(list));
  const [everything, setEverything] = useState(false);
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const p = pickList(addable(model, list), { areas, everything, q });
  const say = (text: string) => text && AccessibilityInfo.announceForAccessibility(text);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.scrim }}>
        <View style={{ maxHeight: '90%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, boxShadow: t.elevation.overlay }}>
          <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
              Add exercise
            </Text>
            <Body tone="slate" bold style={{ marginTop: t.space[3] }}>
              From Spellbook
            </Body>
            <TextInput
              accessibilityLabel="Search exercises"
              value={q}
              onChangeText={(text) => {
                setQ(text);
                say(pickList(addable(model, list), { areas, everything, q: text }).announce);
              }}
              placeholder="Search exercises"
              placeholderTextColor={t.colors.muted}
              style={{ color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3], marginTop: t.space[2] }}
            />
            {p.filterNote || p.narrowLabel ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[2] }}>
                {p.filterNote ? <Body tone="muted">{p.filterNote}</Body> : null}
                <Pressable accessibilityRole="button" onPress={() => setEverything(!everything)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Body tone="accent" bold>
                    {p.narrowLabel || 'Show everything'}
                  </Body>
                </Pressable>
              </View>
            ) : null}
            {note ? <Body style={{ marginTop: t.space[2] }}>{note}</Body> : null}
            {p.items.map((e) => {
              const row = addRow(list, e);
              return (
                <View key={e.name} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.colors.line }}>
                  <View style={{ flex: 1, paddingVertical: t.space[2] }}>
                    <Body bold>{e.name}</Body>
                    {row.detail ? <Body tone="muted">{row.detail}</Body> : null}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={row.addAria}
                    onPress={() => {
                      const r = addTo(list, e);
                      if (!r) return;
                      onAdd(r.list);
                      setNote(r.text);
                      say(r.text);
                    }}
                    style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ color: t.colors.accentDeep, fontSize: t.text.xl, fontWeight: t.weight.bold }}>+</Text>
                  </Pressable>
                </View>
              );
            })}
            {p.emptyNote ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{p.emptyNote}</Body> : null}
            {p.more ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{p.more}</Body> : null}
            <View style={{ marginTop: t.space[5] }}>
              <Button variant="outline" label="Done" onPress={onClose} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
