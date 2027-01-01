import { Box, Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, openURL, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetToday } from '@moonshot/core/widget/today';
import type { WidgetLive } from '@moonshot/core/widget/live';

// The home screen widget (phone-app spec, rule 28; widget option B, before a workout): today's date and streak,
// today's workout and Start, and the week so far. Android draws it on its own, from the props the app last gave it
// (see ./update.ts): all its words come worked out, and its colors are the design system's, for light and dark.
// During a workout (rule 29) it shows the current set with Done set instead. Done set steps to the next set the app
// worked out ahead, and keeps when it was pressed, for the app to do for real (see ./update.ts).
// It runs apart from the app, so it can't use anything declared outside this function.

export type WidgetColors = { canvas: string; surface: string; ink: string; slate: string; muted: string; outline: string; accent: string; accentDeep: string; accentTint: string; mist: string };
/** `days`: today and the six after, by date, so a widget Android redraws after midnight still shows the right day. */
/** `live`: the workout under way, `at` how many of its sets were done on the widget, and when (`pressed`). */
export type WidgetLiveProps = WidgetLive & { at: number; pressed: number[] };
export type TodayWidgetProps = { live: WidgetLiveProps | null; days: Record<string, WidgetToday>; light: WidgetColors; dark: WidgetColors; signedOut: boolean };

const TodayWidget = (props: TodayWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const c = environment.colorScheme === 'dark' ? props.dark : props.light;
  const now = new Date();
  const iso = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  const v = (props.days && props.days[iso]) || null;
  if (!v || !c)
    return (
      <Column modifiers={[fillMaxSize(), background(c ? c.canvas : '#FBF1F3'), cornerRadius(24), paddingAll(16), openURL('moonshot://home')]} verticalArrangement="center">
        <Text style={{ fontSize: 16, fontWeight: 'bold' }} color={c ? c.ink : '#232A45'}>
          Moonshot
        </Text>
        <Text style={{ fontSize: 14 }} color={c ? c.slate : '#5C6684'}>
          {props.signedOut ? 'Sign in to see today’s workout.' : 'Open Moonshot to see today’s workout.'}
        </Text>
      </Column>
    );
  const L = props.live;
  if (L && c) {
    const clock = (ms: number) => {
      const d = new Date(ms);
      const h = d.getHours() % 12 || 12;
      return h + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + (d.getHours() < 12 ? 'AM' : 'PM');
    };
    const mins = L.startedAt ? Math.max(0, Math.floor((now.getTime() - L.startedAt) / 60000)) : L.minutes;
    const set = L.at < L.sets.length ? L.sets[L.at] : null;
    const last = L.at > 0 ? L.sets[L.at - 1] : null;
    const lastAt = L.pressed.length ? L.pressed[L.pressed.length - 1] : 0;
    const restEnds = last ? (last.rest ? lastAt + last.rest * 1000 : 0) : L.restEnds || 0;
    const resting = restEnds > now.getTime();
    const open = 'moonshot://workout/' + L.id;
    return (
      <Column modifiers={[fillMaxSize(), background(c.canvas), cornerRadius(24), paddingAll(16), openURL(open)]} verticalArrangement={{ spacedBy: 8 }}>
        <Text style={{ fontSize: 12, fontWeight: 'bold' }} color={c.slate} maxLines={1}>
          {L.name + ' · ' + mins + ' min' + (L.startedAt ? '' : ' · Paused')}
        </Text>
        {set ? (
          <Column verticalArrangement={{ spacedBy: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: 'bold' }} color={resting ? c.muted : c.accentDeep}>
              {resting ? 'Resting · ends ' + clock(restEnds) : set.label}
            </Text>
            <Text style={{ fontSize: 20, fontWeight: 'bold' }} color={c.ink} maxLines={1}>
              {set.name}
            </Text>
            {set.logged ? (
              <Text style={{ fontSize: 16 }} color={c.slate}>
                {(resting ? 'Next: ' + set.label + ' · ' : '') + set.logged}
              </Text>
            ) : null}
          </Column>
        ) : (
          <Text style={{ fontSize: 20, fontWeight: 'bold' }} color={c.ink}>
            Every set is done
          </Text>
        )}
        {set && !set.timed ? (
          <Button
            colors={{ containerColor: c.accent, contentColor: c.surface }}
            modifiers={[fillMaxWidth()]}
            {...({ target: 'done-set' } as object)}
            onClick={() => ({ live: { ...L, at: L.at + 1, pressed: [...L.pressed, Date.now()] } }) as unknown as void}
          >
            <Text style={{ fontSize: 16, fontWeight: 'bold' }} color={c.surface}>
              Done set
            </Text>
          </Button>
        ) : (
          <Button colors={{ containerColor: c.accent, contentColor: c.surface }} modifiers={[fillMaxWidth(), openURL(open)]}>
            <Text style={{ fontSize: 16, fontWeight: 'bold' }} color={c.surface}>
              {set ? 'Open to start the timed set' : 'Open to finish'}
            </Text>
          </Button>
        )}
      </Column>
    );
  }
  // The week: a filled dot for done, a ring for planned, half for partly done, a dash for missed, and nothing on rest.
  const mark = (s: string) => (s === 'done' ? '●' : s === 'planned' ? '○' : s === 'partly' ? '◐' : s === 'missed' || s === 'shielded' ? '–' : ' ');
  return (
    <Column modifiers={[fillMaxSize(), background(c.canvas), cornerRadius(24), paddingAll(16), openURL('moonshot://home')]} verticalArrangement={{ spacedBy: 8 }}>
      <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween" verticalAlignment="center">
        <Text style={{ fontSize: 12, fontWeight: 'bold' }} color={c.slate}>
          {v.date}
        </Text>
        {v.streak ? (
          <Text style={{ fontSize: 12, fontWeight: 'bold' }} color={c.accentDeep}>
            {v.streak}
          </Text>
        ) : null}
      </Row>
      <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween" verticalAlignment="center">
        <Column verticalArrangement={{ spacedBy: 2 }}>
          <Text style={{ fontSize: 20, fontWeight: 'bold' }} color={c.ink} maxLines={1}>
            {v.title}
          </Text>
          <Text style={{ fontSize: 14 }} color={c.slate} maxLines={1}>
            {v.detail}
          </Text>
          {v.more ? (
            <Text style={{ fontSize: 12 }} color={c.muted}>
              {v.more}
            </Text>
          ) : null}
        </Column>
        {v.button && v.id ? (
          <Button colors={{ containerColor: c.accent, contentColor: c.surface }} modifiers={[openURL('moonshot://workout/' + v.id)]}>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }} color={c.surface}>
              {v.button}
            </Text>
          </Button>
        ) : null}
      </Row>
      <Row modifiers={[fillMaxWidth(), background(c.surface), cornerRadius(16), paddingAll(8)]} horizontalArrangement="spaceBetween">
        {v.week.map((d, i) => (
          <Column key={i} horizontalAlignment="center" verticalArrangement={{ spacedBy: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: d.today ? 'bold' : 'normal' }} color={d.today ? c.accentDeep : c.muted}>
              {d.letter}
            </Text>
            <Box modifiers={[size(20, 20), cornerRadius(10), background(d.today ? c.accentTint : c.surface)]} contentAlignment="center">
              <Text style={{ fontSize: 12 }} color={d.status === 'done' || d.status === 'partly' ? c.accent : d.status === 'planned' ? c.slate : c.outline}>
                {mark(d.status)}
              </Text>
            </Box>
          </Column>
        ))}
      </Row>
    </Column>
  );
};

export default createWidget<TodayWidgetProps>('Today', TodayWidget);
