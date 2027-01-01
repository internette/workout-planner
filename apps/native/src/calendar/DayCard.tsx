import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { DayCard as Card } from '@moonshot/core/calendar/day';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';

// A workout on the Day view, as the web's DayWorkoutCard draws it (calendar spec, rules 4–8): open with its exercises
// and buttons, or folded to a row that opens when tapped.

export function DayCard({
  card,
  onOpenCard,
  onAction,
  extra,
}: {
  card: Card;
  onOpenCard: (id: string) => void;
  onAction: (card: Card, action: string) => void;
  /** Shown inside the card above its buttons, such as Readiness's Move up. */
  extra?: ReactNode;
}) {
  const t = useTheme();
  const [more, setMore] = useState(false);
  const cardStyle = { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline } as const;

  if (!card.open) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: false }}
        accessibilityLabel={['Show ' + card.name, card.programName, card.typeLabel, card.status.toLowerCase() || 'planned', card.meta].filter(Boolean).join(', ')}
        onPress={() => onOpenCard(card.id)}
        style={{ ...cardStyle, flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], paddingVertical: t.space[3], paddingHorizontal: t.space[4], minHeight: 48 }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Tags card={card} />
          <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{card.name}</Text>
          <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>
            {card.status === 'Done' ? card.meta.replace(/^Completed · /, '') : card.meta}
          </Text>
        </View>
        {card.status ? (
          <View style={{ backgroundColor: card.dot === 'done' ? t.colors.accentTint : t.colors.mist, borderRadius: t.radius.full, paddingHorizontal: t.space[2], paddingVertical: 2 }}>
            <Text style={{ color: card.dot === 'done' ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{card.status}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  }

  const shown = more || !card.hiddenCount ? card.exercises : card.exercises.slice(0, 3);
  return (
    <View style={{ ...cardStyle, padding: t.space[6] }}>
      <Tags card={card} />
      <Pressable accessibilityRole="button" onPress={() => onAction(card, 'open')} style={{ minHeight: 36, justifyContent: 'center' }}>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
          {card.name} ›
        </Text>
      </Pressable>
      <Text style={{ color: t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold, marginTop: t.space[1] }}>{card.meta}</Text>
      {card.progress ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[5] }}>
          <View style={{ flex: 1, height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.accentTint, overflow: 'hidden' }}>
            <View style={{ width: `${card.progress.pct}%`, height: '100%', backgroundColor: t.colors.accent, borderRadius: t.radius.full }} />
          </View>
          <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>
            {card.progress.done}/{card.progress.total}
          </Text>
        </View>
      ) : null}
      {card.ridePlan ? <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>{card.ridePlan}</Text> : null}
      {shown.length ? (
        <View style={{ marginTop: t.space[4], gap: t.space[1] }}>
          {shown.map((e) => (
            <View key={e.name} style={{ paddingVertical: t.space[2], borderBottomWidth: 1, borderBottomColor: t.colors.line }}>
              <Text style={{ color: e.done ? t.colors.muted : t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold, textDecorationLine: e.done ? 'line-through' : 'none' }}>
                {e.name}
              </Text>
              {e.detail ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{e.detail}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
      {card.hiddenCount ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore(!more)} style={{ minHeight: 44, justifyContent: 'center', marginTop: t.space[3] }}>
          <Text style={{ color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{more ? 'Show less' : '+ ' + card.hiddenCount + ' more'}</Text>
        </Pressable>
      ) : null}
      {extra}
      <View style={{ marginTop: t.space[5], gap: t.space[2] }}>
        <Button label={card.button} onPress={() => onAction(card, 'main')} />
        {card.startOver ? <Button variant="quiet" label="Start over" onPress={() => onAction(card, 'startOver')} /> : null}
        {card.doToday ? <Button variant="outline" size="sm" label="Do it today instead" onPress={() => onAction(card, 'doToday')} /> : null}
      </View>
    </View>
  );
}

/** Above the name: the program that put it there (when it isn't under the program's heading) and its kind. */
function Tags({ card }: { card: Card }) {
  const t = useTheme();
  const words = [card.programName, card.typeLabel].filter(Boolean).join(' · ');
  return words ? <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginBottom: t.space[1] }}>{words}</Text> : null;
}
