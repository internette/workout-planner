import type { ReactNode } from 'react';
import { Modal, Pressable, Switch, Text, View } from 'react-native';
import { useTheme } from './theme';

// A sheet from the bottom of the screen with its title, and a switch with its label and a line under it: the phone's
// Dialog (variant sheet) and Checkbox switch.

export function SwitchRow({ label, note, value, onChange }: { label: string; note: string; value: boolean; onChange: (on: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[3] }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{label}</Text>
        <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: t.space[1], lineHeight: t.lineHeight(t.text.sm) }}>{note}</Text>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: t.colors.accent, false: t.colors.outline }} thumbColor={t.colors.surface} />
    </View>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: t.colors.scrim }} />
      <View style={{ backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, padding: t.space[5], paddingBottom: t.space[7] }}>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
          {title}
        </Text>
        {children}
      </View>
    </Modal>
  );
}

/** Delete your account permanently?: what goes, that there's no way back, and DELETE typed before it works. */
