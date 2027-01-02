import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { Model } from '@moonshot/core/types';
import { ADD_SEARCH, addPicker } from '@moonshot/core/spellbook/programAdd';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';
import { RunIcon } from './RunIcon';

/**
 * Add a program, from Your programs (programs spec, rule 14), as the web's picker: a search, then the person's own
 * programs not running and the built-in ones, each with its days and how they sit with what's running. Picking one
 * opens its Start sheet; New program opens "How do you want to build it?".
 */
export function AddProgramSheet({ model, todayIso, onClose, onPick, onNew }: { model: Model; todayIso: string; onClose: () => void; onPick: (id: string) => void; onNew: () => void }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const v = useMemo(() => addPicker(model, todayIso, q), [model, todayIso, q]);
  return (
    <Sheet open onClose={onClose} title={v.title}>
      <TextInput
        accessibilityLabel={ADD_SEARCH}
        placeholder={ADD_SEARCH}
        placeholderTextColor={t.colors.muted}
        value={q}
        onChangeText={setQ}
        returnKeyType="search"
        style={{ minHeight: 48, paddingHorizontal: t.space[3], borderRadius: t.radius.md, borderWidth: 1.5, borderColor: t.colors.outline, backgroundColor: t.colors.surface, color: t.colors.ink, fontSize: t.text.base }}
      />
      <ScrollView style={{ maxHeight: 360, marginTop: t.space[4] }} contentContainerStyle={{ gap: t.space[4] }}>
        {v.groups.map((g) => (
          <View key={g.label}>
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginBottom: t.space[1] }}>
              {g.label.toUpperCase()}
            </Text>
            {g.items.map((r) => (
              <Pressable
                key={r.key}
                accessibilityRole="button"
                accessibilityLabel={[r.name, r.meta, r.days, r.tag?.label].filter(Boolean).join('. ')}
                onPress={() => onPick(r.key)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, paddingVertical: t.space[2], backgroundColor: pressed ? t.colors.mist : 'transparent' })}
              >
                <RunIcon icon={r.icon} color={r.iconColor} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.name}</Text>
                    {r.tag ? (
                      <View style={{ paddingHorizontal: t.space[2], paddingVertical: 2, borderRadius: t.radius.full, backgroundColor: r.tag.tone === 'soft' ? t.colors.accentTint : t.colors.mist }}>
                        <Text style={{ color: r.tag.tone === 'soft' ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.tag.label}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Body tone="muted">{r.meta + (r.days ? ' · ' + r.days : '')}</Body>
                </View>
                <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>
                  ›
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
        {!v.groups.length ? <Body tone="muted">{v.noMatch}</Body> : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[4] }}>
        <View style={{ flex: 1 }}>
          <Button variant="quiet" label="Cancel" onPress={onClose} />
        </View>
        <View style={{ flex: 1 }}>
          <Button variant="outline" label="New program" onPress={onNew} />
        </View>
      </View>
    </Sheet>
  );
}
