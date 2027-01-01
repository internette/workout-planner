import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, Text, View } from "react-native";
import {
  canUndo,
  type AssistantChange,
} from "@moonshot/core/assistant/changes";
import {
  noticeText,
  sendersOf,
  whenText,
} from "@moonshot/core/assistant/notice";
import { listChanges, markSeen, undoChange } from "../data/assistantChanges";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useTheme } from "../ui/theme";

// What Claude or ChatGPT changed straight away through the connector, as the web's notice (assistant-plans spec,
// rules 41–44): the usual notice at the top of the Calendar, with Undo for one change or See them for several, which
// opens a sheet listing the week's changes, each with its own Undo. It's looked for when the Calendar shows and when
// the app comes back to the front (back from the chat). The words are shared with the web
// (@moonshot/core/assistant/notice); reading, putting away and undoing go through the server (/api/assistant-changes).

const FAILED = "That didn’t go through. Try again in a moment.";

export function AssistantNotice({
  idToken,
  todayIso,
  onUndone,
}: {
  idToken: () => Promise<string | null>;
  todayIso: string;
  onUndone: () => Promise<unknown>;
}) {
  const t = useTheme();
  const [all, setAll] = useState<AssistantChange[]>([]);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  // Put away here: saving that takes a moment, and the notice shouldn't come back meanwhile.
  const away = useRef(new Set<string>());

  const look = useCallback(async () => {
    const list = await listChanges(idToken, todayIso);
    // Can't be read (offline, say): nothing shows.
    setAll(list ?? []);
  }, [idToken, todayIso]);
  useFocusEffect(
    useCallback(() => {
      void look();
    }, [look]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener(
      "change",
      (s) => s === "active" && void look(),
    );
    return () => sub.remove();
  }, [look]);

  const fresh = all.filter(
    (c) => !c.seen && !c.undone && !away.current.has(c.id),
  );
  const putAway = (list: AssistantChange[]) => {
    list.forEach((c) => away.current.add(c.id));
    setAll((a) => [...a]);
    void markSeen(
      idToken,
      list.map((c) => c.id),
    );
  };
  const undo = async (c: AssistantChange) => {
    setBusy(c.id);
    setProblem("");
    const ok = await undoChange(idToken, c.id, todayIso);
    setBusy("");
    if (!ok) return setProblem(FAILED);
    away.current.add(c.id);
    setAll((a) =>
      a.map((x) => (x.id === c.id ? { ...x, undone: true, seen: true } : x)),
    );
    if (!open) setDone("Put back as it was.");
    await onUndone();
  };
  const close = () => {
    putAway(fresh);
    setOpen(false);
    setProblem("");
  };

  const text = done || noticeText(fresh);
  const now = new Date();
  const link = (label: string, onPress: () => void, a11y?: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      disabled={!!busy}
      onPress={onPress}
      style={{
        minHeight: 44,
        justifyContent: "center",
        paddingHorizontal: t.space[2],
      }}
    >
      <Text
        style={{
          color: t.colors.accentDeep,
          fontSize: t.text.base,
          fontWeight: t.weight.semibold,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <>
      {text ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            marginTop: t.space[4],
            paddingLeft: t.space[3],
            borderRadius: t.radius.md,
            borderWidth: 1,
            borderColor: t.colors.accent,
            backgroundColor: t.colors.surface,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: t.space[1],
            }}
          >
            <Text
              style={{
                flex: 1,
                color: t.colors.ink,
                fontSize: t.text.base,
                lineHeight: t.lineHeight(t.text.base),
                paddingVertical: t.space[3],
              }}
            >
              {text}
            </Text>
            {!done && fresh.length === 1 && canUndo(fresh[0], all)
              ? link("Undo", () => void undo(fresh[0]))
              : null}
            {!done && fresh.length > 1
              ? link("See them", () => setOpen(true))
              : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              onPress={() => (done ? setDone("") : putAway(fresh))}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>
                ✕
              </Text>
            </Pressable>
          </View>
          {problem && !open ? (
            <Text
              accessibilityRole="alert"
              style={{
                color: t.colors.danger,
                fontSize: t.text.base,
                paddingBottom: t.space[3],
              }}
            >
              {problem}
            </Text>
          ) : null}
        </View>
      ) : null}
      <Sheet
        open={open}
        onClose={close}
        title={`Changes from ${sendersOf(all)}`}
      >
        <Text
          style={{
            color: t.colors.slate,
            fontSize: t.text.base,
            lineHeight: t.lineHeight(t.text.base),
            marginTop: t.space[2],
          }}
        >
          Made in your chats this week. Each can be undone for a week.
        </Text>
        <ScrollView style={{ maxHeight: 380, marginTop: t.space[3] }}>
          {all.map((c, i) => {
            const can = canUndo(c, all);
            const meta = [
              whenText(c.at, now),
              !c.undone && !can ? "Undo the later change first" : "",
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <View
                key={c.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: t.space[2],
                  paddingVertical: t.space[2],
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: t.colors.line,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: t.colors.ink,
                      fontSize: t.text.base,
                      lineHeight: t.lineHeight(t.text.base),
                    }}
                  >
                    {c.text}
                  </Text>
                  {meta ? (
                    <Text
                      style={{
                        color: t.colors.muted,
                        fontSize: t.text.sm,
                        marginTop: t.space[1],
                      }}
                    >
                      {meta}
                    </Text>
                  ) : null}
                </View>
                {c.undone ? (
                  <View
                    style={{
                      paddingHorizontal: t.space[2],
                      paddingVertical: t.space[1],
                      borderRadius: t.radius.full,
                      backgroundColor: t.colors.mist,
                    }}
                  >
                    <Text
                      style={{
                        color: t.colors.slate,
                        fontSize: t.text.sm,
                        fontWeight: t.weight.semibold,
                      }}
                    >
                      Undone
                    </Text>
                  </View>
                ) : can ? (
                  link(
                    busy === c.id ? "Undoing…" : "Undo",
                    () => void undo(c),
                    "Undo: " + c.text,
                  )
                ) : null}
              </View>
            );
          })}
        </ScrollView>
        {problem && open ? (
          <Text
            accessibilityRole="alert"
            style={{
              color: t.colors.danger,
              fontSize: t.text.base,
              marginTop: t.space[2],
            }}
          >
            {problem}
          </Text>
        ) : null}
        <View style={{ marginTop: t.space[4] }}>
          <Button variant="outline" label="Done" onPress={close} />
        </View>
      </Sheet>
    </>
  );
}
