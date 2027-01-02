import { useState } from "react";
import { Modal, Pressable, Switch, Text, View } from "react-native";
import { Button } from "../ui/Button";
import { useTheme } from "../ui/theme";

/** Leave your workout?: Pause timer or Keep it running, and Don't ask again. */
export function LeaveSheet({
  open,
  onClose,
  onAnswer,
}: {
  open: boolean;
  onClose: () => void;
  onAnswer: (choice: "pause" | "run", remember: boolean) => void;
}) {
  const t = useTheme();
  const [remember, setRemember] = useState(false);
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Close"
        onPress={onClose}
        style={{ flex: 1, backgroundColor: t.colors.scrim }}
      />
      <View
        style={{
          backgroundColor: t.colors.surface,
          borderTopLeftRadius: t.radius.xl,
          borderTopRightRadius: t.radius.xl,
          padding: t.space[5],
          paddingBottom: t.space[7],
        }}
      >
        <Text
          accessibilityRole="header"
          style={{
            color: t.colors.ink,
            fontSize: t.text.xl,
            fontWeight: t.weight.bold,
          }}
        >
          Leave your workout?
        </Text>
        <Text
          style={{
            color: t.colors.slate,
            fontSize: t.text.base,
            marginTop: t.space[2],
            lineHeight: t.lineHeight(t.text.base),
          }}
        >
          The timer can keep counting while you&apos;re elsewhere, or wait for
          you. Either way, pick up from the day card.
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: t.space[3],
            marginTop: t.space[4],
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                color: t.colors.ink,
                fontSize: t.text.base,
                fontWeight: t.weight.semibold,
              }}
            >
              Don’t ask again
            </Text>
            <Text
              style={{
                color: t.colors.muted,
                fontSize: t.text.sm,
                marginTop: t.space[1],
              }}
            >
              Change it in Settings, under During a workout.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Don’t ask again"
            value={remember}
            onValueChange={setRemember}
            trackColor={{ true: t.colors.accent, false: t.colors.outline }}
            thumbColor={t.colors.surface}
          />
        </View>
        <View
          style={{
            flexDirection: "row",
            gap: t.space[2],
            marginTop: t.space[5],
          }}
        >
          <View style={{ flex: 1 }}>
            <Button
              variant="quiet"
              label="Pause timer"
              onPress={() => onAnswer("pause", remember)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Keep it running"
              onPress={() => onAnswer("run", remember)}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
