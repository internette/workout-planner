import { Pressable, Text, View } from "react-native";
import {
  equipmentGroups,
  equipmentSummary,
  toggleEquipment,
} from "@moonshot/core/editor/create";
import { useTheme } from "./theme";
import { Body, Micro } from "./Type";

// An exercise's equipment, as the web's EquipmentPicker: one row showing what's picked ("Barbell, Bench", or
// "Bodyweight") that opens to the groups of chips, with "Leave it empty for a bodyweight exercise." (workout editor
// spec, rule 19).

export function EquipmentChoice({
  open,
  onToggle,
  picked,
  onChange,
}: {
  open: boolean;
  onToggle: () => void;
  picked: string[];
  onChange: (list: string[]) => void;
}) {
  const t = useTheme();
  return (
    <View style={{ marginTop: t.space[4] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Equipment: " + equipmentSummary(picked)}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={{
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: t.space[2],
          borderBottomWidth: 1,
          borderBottomColor: t.colors.line,
          paddingVertical: t.space[2],
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Micro>Equipment</Micro>
          <Text
            style={{
              color: t.colors.ink,
              fontSize: t.text.base,
              fontWeight: t.weight.semibold,
              marginTop: t.space[1],
            }}
          >
            {equipmentSummary(picked)}
          </Text>
        </View>
        <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>
          {open ? "⌃" : "⌄"}
        </Text>
      </Pressable>
      {open ? (
        <View accessibilityLabel="Equipment" style={{ paddingTop: t.space[1] }}>
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            Leave it empty for a bodyweight exercise.
          </Body>
          {equipmentGroups(picked).map((g) => (
            <View key={g.label} accessibilityLabel={g.label}>
              <Micro
                style={{
                  color: t.colors.muted,
                  marginTop: t.space[3],
                  marginBottom: t.space[2],
                }}
              >
                {g.label}
              </Micro>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: t.space[2],
                }}
              >
                {g.items.map((a) => (
                  <Pressable
                    key={a.name}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: a.on }}
                    onPress={() => onChange(toggleEquipment(picked, a.name))}
                    style={{
                      minHeight: 44,
                      justifyContent: "center",
                      paddingHorizontal: t.space[3],
                      borderRadius: t.radius.full,
                      borderWidth: 1.5,
                      borderColor: a.on ? t.colors.accent : t.colors.line,
                      backgroundColor: t.colors.surface,
                    }}
                  >
                    <Body bold={a.on}>{a.name}</Body>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
