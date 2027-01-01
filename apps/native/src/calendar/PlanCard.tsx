import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, ScrollView, Text, View } from "react-native";
import {
  addedNotice,
  askUrl,
  ASSISTANTS,
  cardTitle,
  changeWith,
  countLabel,
  draftKind,
  planMeta,
  planTag,
  planWeeks,
  reviewLine,
  senderName,
  type Who,
} from "@moonshot/core/assistant/planCard";
import { shortDate, type PlanDraft } from "@moonshot/core/planDraft";
import { WEB_URL } from "../api";
import { decideDraft, latestDraft } from "../data/planDraft";
import { Button } from "../ui/Button";
import { GemCard, GemIcon } from "../ui/GemCard";
import { Sheet } from "../ui/Sheet";
import { Body, Micro } from "../ui/Type";
import { useTheme } from "../ui/theme";

// The plan card from Claude or ChatGPT on the Calendar, as the web's (assistant-plans spec, rules 3–9): a plan waiting
// shows as a card, and Look it over opens the plan by week with Add N workouts, Ask Claude for changes and Don't keep
// it. It's looked for when the Calendar shows and when the app comes back to the front (back from the assistant's
// app). The words are shared with the web (@moonshot/core/assistant/planCard); reading and deciding go through the
// server (/api/plan-draft). A program or a change from the assistant still opens the web app to look over.

const AGAIN = "That didn’t go through. Try again in a moment.";

export function PlanCard({
  idToken,
  onAdded,
}: {
  idToken: () => Promise<string | null>;
  onAdded: (notice: string, firstIso: string) => Promise<unknown>;
}) {
  const t = useTheme();
  const [waiting, setWaiting] = useState<PlanDraft | null>(null);
  const [assistants, setAssistants] = useState<Who[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // Plans added or let go here: until the server's answer is read again, the card doesn't come straight back.
  const decided = useRef(new Set<string>());

  const look = useCallback(async () => {
    const r = await latestDraft(idToken);
    if (!r) return;
    setAssistants(r.assistants);
    setWaiting(
      r.draft && r.assistants.length && !decided.current.has(r.draft.id)
        ? r.draft
        : null,
    );
  }, [idToken]);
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

  if (!waiting) return null;
  const d = waiting;
  const lookOver =
    !d.plan?.program && !d.plan?.change && d.plan?.workouts?.length;
  const close = () => {
    setOpen(false);
    setProblem("");
  };
  const decide = async (how: "add" | "discard") => {
    setBusy(true);
    setProblem("");
    const r = await decideDraft(idToken, d.id, how);
    setBusy(false);
    if (r === "failed") return setProblem(AGAIN);
    decided.current.add(d.id);
    setWaiting(null);
    close();
    if (r === "ok" && how === "add")
      await onAdded(addedNotice(d.plan.workouts), d.plan.workouts[0].date);
    else if (r === "gone") void look();
  };
  const ask = () => {
    void Linking.openURL(askUrl(d, assistants));
    close();
  };
  const weeks = lookOver ? planWeeks(d.plan.workouts) : [];

  return (
    <>
      <View style={{ marginTop: t.space[4] }}>
        <GemCard>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: t.space[3],
            }}
          >
            <GemIcon size={16} />
            <View style={{ flex: 1, minWidth: 160 }}>
              <Text
                style={{
                  color: t.colors.ink,
                  fontSize: t.text.base,
                  fontWeight: t.weight.semibold,
                }}
              >
                {cardTitle(d)}
              </Text>
              <Body tone="slate">
                {lookOver
                  ? `${d.title} · ${countLabel(d.plan.workouts.length)}`
                  : d.title}
              </Body>
            </View>
            <Button
              size="sm"
              label="Look it over"
              a11y={lookOver ? undefined : "Look it over, opens in the web app"}
              onPress={() =>
                lookOver
                  ? setOpen(true)
                  : void Linking.openURL(WEB_URL + "/calendar")
              }
            />
          </View>
        </GemCard>
      </View>
      <Sheet open={open} onClose={close} title={d.title}>
        <Body tone="muted" style={{ marginTop: t.space[1] }}>
          from {senderName(d.source)}
        </Body>
        <ScrollView style={{ maxHeight: 420, marginTop: t.space[3] }}>
          <Body tone="slate">{reviewLine(d)}</Body>
          {weeks.map((wk, i) => (
            <View
              key={wk.start}
              accessibilityLabel={`Week ${i + 1}`}
              style={{
                marginTop: t.space[3],
                padding: t.space[3],
                borderRadius: t.radius.md,
                backgroundColor: t.colors.canvas,
              }}
            >
              <Micro>{wk.label}</Micro>
              {wk.list.map((w, j) => (
                <View
                  key={w.date + w.name + j}
                  style={{
                    paddingVertical: t.space[2],
                    borderTopWidth: j ? 1 : 0,
                    borderTopColor: t.colors.line,
                  }}
                >
                  <Text
                    style={{
                      color: t.colors.ink,
                      fontSize: t.text.base,
                      fontWeight: t.weight.semibold,
                    }}
                  >
                    {planTag(w) ? (
                      <Text
                        style={{
                          color: t.colors.accentDeep,
                          fontSize: t.text.sm,
                        }}
                      >
                        {planTag(w) + "  "}
                      </Text>
                    ) : null}
                    {w.name}
                  </Text>
                  <Body tone="muted">
                    {shortDate(w.date)} · {planMeta(w)}
                  </Body>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
        {problem ? (
          <Text
            accessibilityRole="alert"
            style={{
              color: t.colors.danger,
              fontSize: t.text.base,
              marginTop: t.space[3],
            }}
          >
            {problem}
          </Text>
        ) : null}
        <View style={{ gap: t.space[2], marginTop: t.space[4] }}>
          <Button
            label={"Add " + countLabel(d.plan.workouts.length)}
            busy={busy}
            disabled={busy}
            onPress={() => void decide("add")}
          />
          {assistants.length ? (
            <Button
              variant="outline"
              label={`Ask ${ASSISTANTS[changeWith(d, assistants)].name} for changes`}
              onPress={ask}
            />
          ) : null}
          <Button
            variant="quiet"
            label="Don’t keep it"
            disabled={busy}
            onPress={() => void decide("discard")}
          />
        </View>
      </Sheet>
    </>
  );
}
