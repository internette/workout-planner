import { Text, View } from "react-native";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";
import { rarityOf, type Rarity } from "@moonshot/core/moonwalk/catalog";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useTheme } from "../ui/theme";
import { Body, Micro, Subheading } from "../ui/Type";

// Moonwalk on a Run/Walk or Cycling session, as the web's card and pouch (moonwalk spec, rules 1–6): turning on
// finding things as you go, then how far GPS has counted, what was just found, the glimmers nearby, and the stars the
// pouch has so far. The words come from core moonwalk/card.ts, as the web's do.

type Theme = ReturnType<typeof useTheme>;

/** A rarity's colors: its tint, its fill and its deep shade (slate has no deep, so it's its own). */
export const rarityLook = (t: Theme, rarity: Rarity) => {
  const c = rarityOf(rarity).color;
  const col = t.colors as unknown as Record<string, string>;
  return {
    tint: col[c + "Tint"],
    fill: col[c],
    deep: c === "slate" ? col.slate : col[c + "Deep"],
  };
};

// A Find's placeholder art, as the web's FindGlyph: one shape per rarity, in its color, on its tint, outlined in its
// deep shade. A Find not found yet is a dashed ring with a question mark.
const SHAPES: Record<Rarity, string> = {
  common: "M12 7c4.6 0 8 2.6 8 6s-3.4 6-8 6-8-2.6-8-6 3.4-6 8-6z",
  bright: "M12 3l8 14H4z",
  rare: "M7 4h10l4 6-9 11L3 10z",
  lunar: "M15.5 3A9 9 0 1 0 21 16.5 7.5 7.5 0 0 1 15.5 3z",
};
export function FindGlyph({
  rarity,
  found = true,
  size = 56,
}: {
  rarity: Rarity;
  found?: boolean;
  size?: number;
}) {
  const t = useTheme();
  const l = rarityLook(t, rarity);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: t.radius.md,
        backgroundColor: found ? l.tint : t.colors.mist,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24">
        {found ? (
          <Path
            d={SHAPES[rarity]}
            fill={l.fill}
            stroke={l.deep}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        ) : (
          <>
            <Circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke={t.colors.outline}
              strokeWidth="1.6"
              strokeDasharray="3 3"
            />
            <SvgText
              x="12"
              y="16.5"
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={t.colors.outline}
            >
              ?
            </SvgText>
          </>
        )}
      </Svg>
    </View>
  );
}

function Star({ on }: { on: boolean }) {
  const t = useTheme();
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        d="M12 2.5l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.4l-6.1 3.5 1.5-6.8L2.2 9.5l6.9-.7z"
        fill={on ? t.colors.gold : t.colors.mist}
        stroke={on ? t.colors.goldDeep : t.colors.outline}
        strokeWidth={on ? 1.5 : 1}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const card = (t: Theme) => ({
  backgroundColor: t.colors.surface,
  borderRadius: t.radius.lg,
  boxShadow: t.elevation.hairline,
  padding: t.space[4],
  marginTop: t.space[4],
});

export type CardView =
  | { kind: "unopened"; note: string; onOpen: () => void; busy: boolean }
  | { kind: "start"; note: string; onStart: () => void }
  | {
      kind: "collecting";
      miles: string;
      justFound: { name: string; rarity: Rarity; line: string } | null;
      map: React.ReactNode;
      nearby: string;
      compass: string;
      charmNote: string;
      stars: number;
      maxStars: number;
      next: string;
      newMiles: string;
      status: string;
      error: boolean;
      onStop: () => void;
    };

export function MoonwalkCard({ v }: { v: CardView }) {
  const t = useTheme();
  if (v.kind === "unopened")
    return (
      <View style={card(t)}>
        <Micro>Moonwalk</Micro>
        <Body tone="muted" style={{ marginTop: t.space[2] }}>
          {v.note}
        </Body>
        <View style={{ marginTop: t.space[3], alignSelf: "flex-start" }}>
          <Button
            variant="outline"
            size="sm"
            label="Open your pouch"
            busy={v.busy}
            onPress={v.onOpen}
          />
        </View>
      </View>
    );
  if (v.kind === "start")
    return (
      <View style={card(t)}>
        <Micro>Moonwalk</Micro>
        <Body tone="muted" style={{ marginTop: t.space[2] }}>
          {v.note}
        </Body>
        <View style={{ marginTop: t.space[3], alignSelf: "flex-start" }}>
          <Button
            variant="outline"
            size="sm"
            label="Find things as I go"
            onPress={v.onStart}
          />
        </View>
      </View>
    );
  return (
    <View style={card(t)}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
        }}
      >
        <Micro>Moonwalk</Micro>
        <Text
          style={{
            color: t.colors.muted,
            fontSize: t.text.sm,
            fontVariant: ["tabular-nums"],
          }}
        >
          {v.miles + " mi"}
        </Text>
      </View>
      {v.justFound ? (
        <View
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={
            "You found " + v.justFound.name + ". " + v.justFound.line
          }
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: t.space[3],
            marginTop: t.space[3],
            padding: t.space[3],
            borderRadius: t.radius.md,
            backgroundColor: rarityLook(t, v.justFound.rarity).tint,
          }}
        >
          <FindGlyph rarity={v.justFound.rarity} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>
              You found
            </Text>
            <Subheading>{v.justFound.name}</Subheading>
            <Text
              style={{
                color: rarityLook(t, v.justFound.rarity).deep,
                fontSize: t.text.sm,
              }}
            >
              {v.justFound.line}
            </Text>
          </View>
        </View>
      ) : null}
      {v.map}
      {v.nearby ? (
        <Text
          style={{
            color: t.colors.muted,
            fontSize: t.text.sm,
            marginTop: t.space[2],
          }}
        >
          {v.nearby}
        </Text>
      ) : null}
      {v.compass ? (
        <Text
          style={{
            color: t.colors.ink,
            fontSize: t.text.sm,
            marginTop: t.space[1],
          }}
        >
          {v.compass}
        </Text>
      ) : null}
      {v.charmNote ? (
        <Text
          style={{
            color: t.colors.muted,
            fontSize: t.text.sm,
            marginTop: t.space[1],
          }}
        >
          {v.charmNote}
        </Text>
      ) : null}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={v.stars + " of " + v.maxStars + " stars"}
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 2,
          marginTop: t.space[3],
        }}
      >
        {Array.from({ length: v.maxStars }, (_, i) => (
          <Star key={i} on={i < v.stars} />
        ))}
      </View>
      <Body style={{ marginTop: t.space[2] }}>{v.next}</Body>
      {v.newMiles ? (
        <Text
          style={{
            color: t.colors.muted,
            fontSize: t.text.sm,
            marginTop: t.space[1],
          }}
        >
          {v.newMiles}
        </Text>
      ) : null}
      <Text
        accessibilityLiveRegion="polite"
        style={{
          color: v.error ? t.colors.danger : t.colors.muted,
          fontSize: t.text.sm,
          marginTop: t.space[2],
        }}
      >
        {v.status}
      </Text>
      <View style={{ marginTop: t.space[2], alignSelf: "flex-start" }}>
        <Button
          variant="quiet"
          size="sm"
          label="Stop collecting"
          onPress={v.onStop}
        />
      </View>
    </View>
  );
}

/** A finished session's pouch, opened: a Find for each star, and which are new to the Starbook. */
export function PouchSheet({
  pouch,
  onDone,
  onStarbook,
}: {
  pouch: {
    title: string;
    note: string;
    finds: { key: string; name: string; rarity: Rarity; isNew: boolean }[];
  } | null;
  onDone: () => void;
  onStarbook: () => void;
}) {
  const t = useTheme();
  return (
    <Sheet open={!!pouch} onClose={onDone} title={pouch ? pouch.title : ""}>
      {pouch ? (
        <View>
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {pouch.note}
          </Body>
          {pouch.finds.length ? (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: t.space[3],
                marginTop: t.space[4],
              }}
            >
              {pouch.finds.map((f) => (
                <View
                  key={f.key}
                  accessible
                  accessibilityLabel={
                    f.name +
                    ", " +
                    rarityOf(f.rarity).label +
                    ", " +
                    (f.isNew ? "new" : "a copy")
                  }
                  style={{ width: 88, alignItems: "center", gap: t.space[1] }}
                >
                  <FindGlyph rarity={f.rarity} />
                  <Text
                    style={{
                      color: t.colors.ink,
                      fontSize: t.text.sm,
                      fontWeight: t.weight.semibold,
                      textAlign: "center",
                    }}
                  >
                    {f.name}
                  </Text>
                  <Text
                    style={{
                      color: rarityLook(t, f.rarity).deep,
                      fontSize: t.text.sm,
                    }}
                  >
                    {rarityOf(f.rarity).label +
                      " · " +
                      (f.isNew ? "New" : "Copy")}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: t.space[2],
              marginTop: t.space[5],
            }}
          >
            <Button variant="quiet" label="Done" onPress={onDone} />
            {pouch.finds.length ? (
              <View style={{ flex: 1 }}>
                <Button label="See in Starbook" onPress={onStarbook} />
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
