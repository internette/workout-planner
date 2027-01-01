import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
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
import { decideDraft, keepProgram, latestDraft } from "../data/planDraft";
import { keptNotice, programLine } from "@moonshot/core/assistant/programLook";
import { ProgramLook } from "./ProgramLook";
import {
  appliedText,
  changeRequest,
  planIn,
} from "@moonshot/core/coach/checkIn";
import { changeLine } from "@moonshot/core/coach/assistantChange";
import type { Model } from "@moonshot/core/types";
import { sendChange } from "../data/coach";
import { ChangeSheet, dayText } from "../progress/CheckIn";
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
  onKept,
  onChanged,
  model,
  todayIso,
}: {
  idToken: () => Promise<string | null>;
  onAdded: (notice: string, firstIso: string) => Promise<unknown>;
  /** A program kept (Start program or Save for later): opens its page with the notice. */
  onKept: (notice: string, programId: string) => Promise<unknown>;
  /** A change made (rule 51): the Calendar reloads and says what changed. */
  onChanged: (notice: string) => Promise<unknown>;
  /** The plan on the phone, which a change is worked out from, as it is now. */
  model: Model;
  todayIso: string;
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
  const kind = draftKind(d);
  const lookOver = kind === "plan";
  const program = kind === "program" ? d.plan.program! : null;
  const change = kind === "change" ? d.plan.change! : null;
  // Worked out from the calendar as it is now, each time it's shown (rules 51–52).
  const changePlan = change ? planIn(model, change, todayIso) : null;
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
  // Made, a change saves through the server as the check-in's does, then its draft is marked made; not made, it says
  // why and the sheet stays.
  const makeChange = async () => {
    const req = changePlan ? changeRequest(changePlan, todayIso) : null;
    if (!change || !changePlan || !req) return;
    setBusy(true);
    setProblem("");
    const ok = await sendChange(idToken, req.body);
    if (!ok) {
      setBusy(false);
      return setProblem(AGAIN);
    }
    await decideDraft(idToken, d.id, "applied");
    setBusy(false);
    decided.current.add(d.id);
    setWaiting(null);
    close();
    await onChanged(appliedText(change.kind, changePlan, shortDate) + ".");
  };
  // Kept, a program opens on its page with the notice (rule 48); not kept, it says why and the page stays.
  const keep = async () => {
    setBusy(true);
    setProblem("");
    const r = await keepProgram(idToken, d.id);
    setBusy(false);
    if (!r) return setProblem(AGAIN);
    decided.current.add(d.id);
    setWaiting(null);
    close();
    if (r === "gone") void look();
    else await onKept(keptNotice(d.plan.program!), r.programId);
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
                  : program
                    ? programLine(program)
                    : changePlan
                      ? changeLine(changePlan, (iso) => dayText(iso, true)) ||
                        d.title
                      : d.title}
              </Body>
            </View>
            <Button
              size="sm"
              label="Look it over"
              a11y={
                kind !== "empty"
                  ? undefined
                  : "Look it over, opens in the web app"
              }
              onPress={() =>
                kind !== "empty"
                  ? setOpen(true)
                  : void Linking.openURL(WEB_URL + "/calendar")
              }
            />
          </View>
        </GemCard>
      </View>
      {change && changePlan && open ? (
        <ChangeSheet
          sheet={{ s: change, plan: changePlan }}
          saving={busy}
          problem={problem || null}
          onClose={close}
          onConfirm={() => void makeChange()}
          t={t}
          aside={`from ${senderName(d.source)}`}
          cancel={{
            label: "Don’t keep it",
            onPress: () => void decide("discard"),
          }}
          extra={
            <>
              {change.text ? (
                <Body tone="slate">
                  <Text
                    style={{
                      color: t.colors.ink,
                      fontWeight: t.weight.semibold,
                    }}
                  >
                    {senderName(d.source)}:{" "}
                  </Text>
                  {change.text}
                </Body>
              ) : null}
              {assistants.length ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={ask}
                  style={{
                    minHeight: 44,
                    justifyContent: "center",
                    alignSelf: "flex-start",
                  }}
                >
                  <Text
                    style={{
                      color: t.colors.accentDeep,
                      fontSize: t.text.base,
                      fontWeight: t.weight.semibold,
                    }}
                  >
                    Ask {ASSISTANTS[changeWith(d, assistants)].name} for changes
                  </Text>
                </Pressable>
              ) : null}
            </>
          }
        />
      ) : null}
      {program && open ? (
        <ProgramLook
          program={program}
          from={senderName(d.source)}
          busy={busy}
          problem={problem}
          onClose={close}
          onKeep={() => void keep()}
          onAsk={assistants.length ? ask : null}
          onDiscard={() => void decide("discard")}
        />
      ) : null}
      <Sheet open={open && lookOver} onClose={close} title={d.title}>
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
