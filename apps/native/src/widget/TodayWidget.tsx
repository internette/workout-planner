import { Box, Button, Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, openURL, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetToday } from '@moonshot/core/widget/today';

// The home screen widget (phone-app spec, rule 28; widget option B, before a workout): today's date and streak,
// today's workout and Start, and the week so far. Android draws it on its own, from the props the app last gave it
// (see ./update.ts): all its words come worked out, and its colors are the design system's, for light and dark.
// It runs apart from the app, so it can't use anything declared outside this function.

export type WidgetColors = { canvas: string; surface: string; ink: string; slate: string; muted: string; outline: string; accent: string; accentDeep: string; accentTint: string; mist: string };
/** `days`: today and the six after, by date, so a widget Android redraws after midnight still shows the right day. */
export type TodayWidgetProps = { days: Record<string, WidgetToday>; light: WidgetColors; dark: WidgetColors; signedOut: boolean };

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
