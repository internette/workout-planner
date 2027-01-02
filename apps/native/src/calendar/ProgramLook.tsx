import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { lookOver } from "@moonshot/core/assistant/programLook";
import type { ProgramDraft } from "@moonshot/core/programDraft";
import { Button } from "../ui/Button";
import { useTheme } from "../ui/theme";

// A program from Claude or ChatGPT, on the coach's look-over page as the web shows it (assistant-plans spec, rules
// 45–48; coach spec, rule 31): "Draft from Claude · not saved yet", its shape, Claude's reasons, each block with its
// weekdays, and each workout opening to its exercises, with the look-over's own buttons. The page's words are shared
// with the web (@moonshot/core/assistant/programLook). The coach's own wizard uses it too (phone-app spec, rule 57), with
// "Draft · not saved yet", ‹ Answers, From your training and Your goals, and Change something.

export function ProgramLook({
  program,
  from,
  busy,
  problem,
  onClose,
  onKeep,
  onAsk,
  onDiscard,
  draftLine,
  onBack,
  extra,
  askLabel,
  children,
}: {
  program: ProgramDraft;
  /** "Claude", "ChatGPT" or "Your assistant". */
  from: string;
  busy: boolean;
  problem: string;
  onClose: () => void;
  onKeep: (start: boolean) => void;
  /** Ask the assistant for changes, when one is on. */
  onAsk: (() => void) | null;
  onDiscard: () => void;
  /** The line at the top; "Draft from Claude · not saved yet" unless given. */
  draftLine?: string;
  /** ‹ Answers, back to the wizard's answers, in the Close button's place. */
  onBack?: () => void;
  /** Cards under the reasons: From your training and Your goals. */
  extra?: ReactNode;
  /** The ask button's words; "Ask Claude for changes" unless given. */
  askLabel?: string;
  /** A sheet over the page, such as Change something. */
  children?: ReactNode;
}) {
  const t = useTheme();
  const v = lookOver(program);
  const [open, setOpen] = useState<string | null>(null);
  const muted = {
    color: t.colors.muted,
    fontSize: t.text.base,
    lineHeight: t.lineHeight(t.text.base),
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
        <ScrollView
          contentContainerStyle={{
            padding: t.space[5],
            paddingBottom: t.space[7],
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              minHeight: 44,
            }}
          >
            {onBack ? (
              <Button variant="quiet" size="sm" label="‹ Answers" a11y="Back to your answers" onPress={onBack} />
            ) : null}
            <Text style={muted}>{draftLine ?? `Draft from ${from} · not saved yet`}</Text>
            {onBack ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                marginRight: -t.space[2],
              }}
            >
              <Text style={{ color: t.colors.muted, fontSize: t.text.lg }}>
                ✕
              </Text>
            </Pressable>
            )}
          </View>
          <Text
            accessibilityRole="header"
            style={{
              color: t.colors.ink,
              fontSize: t.text["2xl"],
              fontWeight: t.weight.bold,
              marginTop: t.space[2],
            }}
          >
            {program.name}
          </Text>
          <Text style={[muted, { marginTop: t.space[1] }]}>{v.shape}</Text>
          {program.summary ? (
            <View
              style={{
                marginTop: t.space[4],
                padding: t.space[3],
                borderRadius: t.radius.lg,
                backgroundColor: t.colors.surface,
                boxShadow: t.elevation.hairline,
              }}
            >
              <Text
                style={{
                  color: t.colors.ink,
                  fontSize: t.text.base,
                  lineHeight: t.lineHeight(t.text.base),
                }}
              >
                <Text
                  style={{
                    color: t.colors.accentDeep,
                    fontWeight: t.weight.bold,
                  }}
                >
                  {from}:{" "}
                </Text>
                {program.summary}
              </Text>
            </View>
          ) : null}
          {extra}
          {v.blocks.map((blk) => (
            <View key={blk.title} style={{ marginTop: t.space[6] }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: t.space[2],
                }}
              >
                <Text
                  accessibilityRole="header"
                  style={{
                    flex: 1,
                    color: t.colors.ink,
                    fontSize: t.text.base,
                    fontWeight: t.weight.semibold,
                  }}
                >
                  {blk.title}
                </Text>
                <Text style={muted}>{blk.kind}</Text>
              </View>
              {blk.climb ? (
                <Text style={[muted, { marginTop: t.space[1] }]}>
                  {blk.climb}
                </Text>
              ) : null}
              <View
                style={{
                  flexDirection: "row",
                  gap: t.space[1],
                  marginTop: t.space[3],
                }}
              >
                {blk.days.map((d, i) => (
                  <View
                    key={i}
                    accessible
                    accessibilityLabel={d.label}
                    style={{
                      flex: 1,
                      minHeight: 44,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: t.radius.md,
                      backgroundColor: d.on
                        ? t.colors.accentTint
                        : t.colors.surface,
                    }}
                  >
                    <Text
                      style={{
                        color: d.on ? t.colors.accentDeep : t.colors.muted,
                        fontSize: t.text.sm,
                        fontWeight: t.weight.bold,
                      }}
                    >
                      {d.letter}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={{ gap: t.space[2], marginTop: t.space[3] }}>
                {blk.workouts.map((w) => {
                  const isOpen = open === w.key;
                  return (
                    <View
                      key={w.key}
                      style={{
                        borderRadius: t.radius.md,
                        backgroundColor: t.colors.surface,
                      }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isOpen }}
                        onPress={() => setOpen(isOpen ? null : w.key)}
                        style={{
                          minHeight: 44,
                          flexDirection: "row",
                          alignItems: "center",
                          paddingHorizontal: t.space[3],
                          paddingVertical: t.space[2],
                        }}
                      >
                        <Text
                          style={{
                            flex: 1,
                            color: t.colors.ink,
                            fontSize: t.text.base,
                          }}
                        >
                          <Text style={{ fontWeight: t.weight.semibold }}>
                            {w.name}
                          </Text>
                          <Text style={{ color: t.colors.muted }}>
                            {w.line}
                          </Text>
                        </Text>
                        <Text
                          style={{
                            color: t.colors.muted,
                            fontSize: t.text.base,
                          }}
                        >
                          {isOpen ? "⌃" : "⌄"}
                        </Text>
                      </Pressable>
                      {isOpen ? (
                        <View
                          style={{
                            paddingHorizontal: t.space[3],
                            paddingBottom: t.space[2],
                          }}
                        >
                          {w.note ? <Text style={muted}>{w.note}</Text> : null}
                          {w.exercises.map((e, i) => (
                            <View
                              key={i}
                              style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                gap: t.space[2],
                                paddingVertical: t.space[1],
                                borderTopWidth: i ? 1 : 0,
                                borderTopColor: t.colors.line,
                              }}
                            >
                              <Text
                                style={{
                                  flex: 1,
                                  color: t.colors.ink,
                                  fontSize: t.text.base,
                                }}
                              >
                                {e.name}
                                {e.isNew ? (
                                  <Text
                                    style={{
                                      color: t.colors.accentDeep,
                                      fontSize: t.text.sm,
                                      fontWeight: t.weight.bold,
                                    }}
                                  >
                                    {"  New to you"}
                                  </Text>
                                ) : null}
                              </Text>
                              <Text style={muted}>{e.sets}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
          {problem ? (
            <Text
              accessibilityRole="alert"
              style={{
                color: t.colors.danger,
                fontSize: t.text.base,
                marginTop: t.space[5],
              }}
            >
              {problem}
            </Text>
          ) : null}
          <View style={{ gap: t.space[2], marginTop: t.space[6] }}>
            <Button
              label="Start program"
              busy={busy}
              disabled={busy}
              onPress={() => onKeep(true)}
            />
            <Button
              variant="outline"
              label="Save for later"
              disabled={busy}
              onPress={() => onKeep(false)}
            />
            {onAsk ? (
              <Button
                variant="outline"
                label={askLabel ?? `Ask ${from} for changes`}
                disabled={busy}
                onPress={onAsk}
              />
            ) : null}
            <Button
              variant="quiet"
              label="Don’t keep it"
              disabled={busy}
              onPress={onDiscard}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
      {children}
    </Modal>
  );
}
