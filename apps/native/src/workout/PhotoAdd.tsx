import { useMemo, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { EQUIPMENT } from "@moonshot/core/constants";
import {
  addFound,
  addLabel,
  addNote,
  byKit,
  FIRST_KIT,
  foundNote,
  photoList,
  startArea,
  type PhotoResult,
} from "@moonshot/core/editor/photo";
import { musclesKnown } from "@moonshot/core/muscles";
import type { Exercise, Model } from "@moonshot/core/types";
import { askScan, pickPhoto, shrink } from "../data/scan";
import { Button } from "../ui/Button";
import { SegmentedControl } from "../ui/SegmentedControl";
import { useTheme } from "../ui/theme";
import { Body } from "../ui/Type";

// Add exercise's From a photo, as the web's (workout editor spec, rule 20; equipment scan spec): take or choose a photo
// of a piece of equipment and the coach says what it is and which exercises it's good for, Spellbook ones first, then
// new ones. Picking the equipment from the chips does the same from the Spellbook alone: no photo, no coach request,
// and it works offline. Tick several and add them in one go; new ones are saved to the Spellbook too. The photo is
// shrunk on the phone, sent once and not kept.

const FALLBACK = "pick it from the list";

function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: "center",
        paddingHorizontal: t.space[3],
        borderRadius: t.radius.full,
        borderWidth: 1.5,
        borderColor: on ? t.colors.accent : t.colors.line,
        backgroundColor: pressed ? t.colors.canvas : t.colors.surface,
      })}
    >
      <Body bold={on}>{label}</Body>
    </Pressable>
  );
}

function Tick({ on, color }: { on: boolean; color: string }) {
  const t = useTheme();
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: t.radius.sm,
        borderWidth: 2,
        borderColor: on ? t.colors.accent : t.colors.line,
        backgroundColor: on ? t.colors.accent : t.colors.surface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {on ? (
        <Svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="M5 12l5 5 9-10" />
        </Svg>
      ) : null}
    </View>
  );
}

export function PhotoAdd({
  model,
  list,
  addable,
  workoutName,
  online,
  idToken,
  onAdd,
  onFresh,
}: {
  model: Model;
  list: Exercise[];
  addable: Exercise[];
  workoutName: string;
  online: boolean;
  idToken: () => Promise<string | null>;
  onAdd: (list: Exercise[], text: string) => void;
  onFresh: (fresh: Exercise[]) => void;
}) {
  const t = useTheme();
  const workoutAreas = useMemo(
    () =>
      list
        .flatMap((e) => e.areas || [])
        .filter((a, i, all) => all.indexOf(a) === i),
    [list],
  );
  const [result, setResult] = useState<PhotoResult | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [more, setMore] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [area, setArea] = useState("All");

  const show = (r: PhotoResult) => {
    setResult(r);
    setTicked([]);
    setArea(startArea(workoutAreas, r.exercises));
    setPicking(false);
  };
  const take = async (from: "camera" | "library") => {
    const p = await pickPhoto(from);
    if (p === "denied")
      return setProblem(
        "Moonshot can’t use the camera. Choose from photos instead, or allow the camera in your phone’s settings.",
      );
    if (!p) return;
    setResult(null);
    setPhoto(p.uri);
    setProblem("");
    setBusy(true);
    try {
      const data = await shrink(p).catch(() => null);
      if (!data)
        return setProblem("Couldn’t open that photo. Try another one.");
      const answer = await askScan(
        idToken,
        data,
        workoutAreas[0] ?? null,
        FALLBACK,
      );
      setLeft(answer.left);
      if (answer.scan) show({ ...answer.scan, fromPhoto: true });
      else setProblem(answer.problem);
    } finally {
      setBusy(false);
    }
  };
  const pick = (kit: string) => {
    const r = byKit(addable, kit);
    setProblem(r.problem);
    show(r.result);
  };
  const remove = () => {
    setPhoto(null);
    setProblem("");
    setResult(null);
  };

  const view = result ? photoList(result, addable, list, area) : null;
  const chosen = view ? view.open.filter((x) => ticked.includes(x.name)) : [];
  const anyNew = chosen.some((x) => !x.known);
  const add = () => {
    const r = addFound(list, addable, chosen, {
      kit: model.builtins.some((e) => e.equipment !== undefined),
      muscles: musclesKnown(model),
    });
    setTicked([]);
    if (!r) return;
    onAdd(r.list, r.text);
    if (r.fresh.length) onFresh(r.fresh);
  };

  const found = result ? (
    <View style={{ gap: t.space[1] }}>
      <Text
        style={{
          color: t.colors.ink,
          fontSize: t.text.lg,
          fontWeight: t.weight.semibold,
        }}
      >
        {result.equipment.join(" and ")}
      </Text>
      {result.what ? (
        <Body tone="slate" style={{ fontSize: t.text.sm }}>
          {result.what}
        </Body>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: picking }}
        onPress={() => setPicking(!picking)}
        style={{
          minHeight: 44,
          justifyContent: "center",
          alignSelf: "flex-start",
        }}
      >
        <Body tone="accent" bold>
          Not it? Change
        </Body>
      </Pressable>
    </View>
  ) : busy ? (
    <View accessibilityLiveRegion="polite">
      <Body tone="slate">Looking at your photo…</Body>
    </View>
  ) : null;

  return (
    <View style={{ marginTop: t.space[4] }}>
      {photo ? (
        <View
          style={{
            flexDirection: "row",
            gap: t.space[3],
            padding: t.space[3],
            borderRadius: t.radius.lg,
            backgroundColor: t.colors.canvas,
          }}
        >
          <Image
            source={{ uri: photo }}
            accessibilityLabel="Your photo of the equipment"
            style={{ width: 88, height: 88, borderRadius: t.radius.md }}
          />
          <View style={{ flex: 1, gap: t.space[2] }}>
            {found}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: t.space[2],
              }}
            >
              <Button
                variant="outline"
                size="sm"
                label="Take another"
                disabled={busy || !online}
                onPress={() => take("camera")}
              />
              <Button
                variant="quiet"
                size="sm"
                label="Remove"
                onPress={remove}
              />
            </View>
          </View>
        </View>
      ) : result ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: t.space[2],
          }}
        >
          <View style={{ flex: 1 }}>{found}</View>
          <Button
            variant="quiet"
            size="sm"
            label="Start over"
            onPress={remove}
          />
        </View>
      ) : (
        <View
          style={{
            alignItems: "center",
            gap: t.space[2],
            padding: t.space[5],
            borderRadius: t.radius.lg,
            backgroundColor: t.colors.canvas,
          }}
        >
          <Text
            accessibilityRole="header"
            style={{
              color: t.colors.ink,
              fontSize: t.text.lg,
              fontWeight: t.weight.semibold,
              textAlign: "center",
            }}
          >
            Take a photo of the equipment
          </Text>
          <Body tone="slate" style={{ textAlign: "center" }}>
            A machine, rack, bench or weights. Keep people out of the shot.
          </Body>
          <View
            style={{
              alignSelf: "stretch",
              gap: t.space[2],
              marginTop: t.space[2],
            }}
          >
            <Button
              variant="outline"
              label="Take photo"
              disabled={!online}
              onPress={() => take("camera")}
            />
            <Button
              variant="outline"
              label="Choose from photos"
              disabled={!online}
              onPress={() => take("library")}
            />
          </View>
          {!online ? (
            <Body
              tone="slate"
              style={{ textAlign: "center", fontSize: t.text.sm }}
            >
              Needs a connection. You can still pick the equipment below.
            </Body>
          ) : null}
        </View>
      )}

      {problem ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            marginTop: t.space[3],
            padding: t.space[3],
            borderRadius: t.radius.md,
            backgroundColor: t.colors.goldTint,
            borderWidth: 1,
            borderColor: t.colors.goldDeep,
          }}
        >
          <Body>{problem}</Body>
        </View>
      ) : null}

      {!busy && (!result || picking || problem) ? (
        <View style={{ marginTop: t.space[5] }}>
          <Body tone="slate" bold>
            {result ? "Pick the equipment" : "Or pick what you’ve got"}
          </Body>
          <View
            accessibilityLabel="Equipment"
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: t.space[2],
              marginTop: t.space[2],
            }}
          >
            {(more ? EQUIPMENT : FIRST_KIT).map((kit) => (
              <Chip
                key={kit}
                label={kit}
                on={!result?.fromPhoto && result?.equipment[0] === kit}
                onPress={() => pick(kit)}
              />
            ))}
            {more ? null : <Chip label="More…" onPress={() => setMore(true)} />}
          </View>
          <Body
            tone="slate"
            style={{ marginTop: t.space[2], fontSize: t.text.sm }}
          >
            Picking needs no photo and uses no coach request.
          </Body>
        </View>
      ) : null}

      {view && view.open.length ? (
        <View style={{ marginTop: t.space[5] }}>
          {view.areas.length ? (
            <SegmentedControl
              label="Show exercises for"
              options={view.areas}
              value={area}
              onChange={setArea}
            />
          ) : null}
          {view.groups.map((g) => (
            <View key={g.label} style={{ marginTop: t.space[4] }}>
              <Body tone="slate" bold>
                {g.label + "  " + g.items.length}
              </Body>
              {g.items.map((x) => {
                const on = ticked.includes(x.name);
                const note = foundNote(x);
                return (
                  <Pressable
                    key={x.name}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={
                      x.name +
                      (x.known ? "" : ", new") +
                      (note ? ", " + note : "")
                    }
                    onPress={() =>
                      setTicked((all) =>
                        on
                          ? all.filter((n) => n !== x.name)
                          : all.concat(x.name),
                      )
                    }
                    style={{
                      flexDirection: "row",
                      gap: t.space[3],
                      alignItems: "flex-start",
                      minHeight: 44,
                      paddingVertical: t.space[2],
                    }}
                  >
                    <Tick on={on} color={t.colors.surface} />
                    <View style={{ flex: 1 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: t.space[2],
                        }}
                      >
                        <Body bold>{x.name}</Body>
                        {x.known ? null : (
                          <View
                            style={{
                              paddingHorizontal: t.space[2],
                              borderRadius: t.radius.full,
                              backgroundColor: t.colors.accentTint,
                            }}
                          >
                            <Text
                              style={{
                                color: t.colors.accentDeep,
                                fontSize: t.text.sm,
                                fontWeight: t.weight.semibold,
                              }}
                            >
                              New
                            </Text>
                          </View>
                        )}
                      </View>
                      {note ? (
                        <Body tone="slate" style={{ fontSize: t.text.sm }}>
                          {note}
                        </Body>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={{ marginTop: t.space[5] }}>
            <Button
              label={addLabel(chosen.length, workoutName)}
              disabled={!chosen.length}
              onPress={add}
            />
            {addNote(anyNew, left) ? (
              <Body
                tone="slate"
                style={{
                  marginTop: t.space[2],
                  textAlign: "center",
                  fontSize: t.text.sm,
                }}
              >
                {addNote(anyNew, left)}
              </Body>
            ) : null}
          </View>
        </View>
      ) : null}
      {view?.allIn ? (
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Everything found is in this workout now.
        </Body>
      ) : null}
    </View>
  );
}
