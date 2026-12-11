'use client';

import { useState } from 'react';
import { Card } from '../../src/card';
import { colors, themed } from '../../src/colors';
import { ACCENTS } from '../../src/colors/themes';
import { Bike, Dumbbell, DumbbellSmall, DumbbellUpright, LotusFlower, Lunge, Runner } from '../../src/icons';
import { IconChoiceGroup } from '../../src/icon-choice-group';
import { IconTile } from '../../src/icon-tile';
import { Label } from '../../src/text-field';
import { Text } from '../../src/typography';
import { DocPage, h2, note } from '../docs';

// The app's workout icons: the glyph for each key it stores, and its name.
const WORKOUT_ICONS = [
  { value: 'h', label: 'Dumbbell', Glyph: Dumbbell },
  { value: 'v', label: 'Upright dumbbell', Glyph: DumbbellUpright },
  { value: 'd', label: 'Small dumbbell', Glyph: DumbbellSmall },
  { value: 'bike', label: 'Bike', Glyph: Bike },
  { value: 'flower', label: 'Lotus flower', Glyph: LotusFlower },
  { value: 'lunge', label: 'Lunge', Glyph: Lunge },
  { value: 'run', label: 'Runner', Glyph: Runner },
];
const glyphOf = (value: string) => (WORKOUT_ICONS.find((i) => i.value === value) || WORKOUT_ICONS[0]).Glyph;
const SWATCHES = [
  { value: colors.accent, label: 'Pink' },
  { value: colors.periwinkle, label: 'Periwinkle' },
  { value: colors.teal, label: 'Teal' },
  { value: colors.slate, label: 'Slate' },
  { value: colors.peach, label: 'Peach' },
];
const icons = (color?: string) =>
  WORKOUT_ICONS.map(({ value, label, Glyph }) => ({
    value,
    label: label + ' icon',
    icon: <Glyph color={themed(color) || 'var(--color-accent)'} />,
  }));
const swatches = SWATCHES.map((s) => ({ ...s, color: themed(s.value) }));
// The theme colors, as fixed colors: this setting picks the theme, so its swatches don't follow it.
const ACCENT_SWATCHES = ACCENTS.map((a) => ({
  value: a.name,
  label: a.label,
  color: a.swatch,
}));

export default function IconChoiceGroupPage() {
  const [icon, setIcon] = useState<string>('h');
  const [workoutIcon, setWorkoutIcon] = useState<string>('h');
  const WorkoutGlyph = glyphOf(workoutIcon);
  const [color, setColor] = useState<string>(colors.teal);
  const [accent, setAccent] = useState<string>('pink');

  return (
    <DocPage title="Icon choice group">
      <p style={{ ...note, marginTop: 8 }}>
        Pick one icon, or one color, from a set shown as pictures. Import it from{' '}
        <code>@moonshot/design-system/icon-choice-group</code>. Give every option a <code>label</code>: the buttons only show a
        picture, so the label is what a screen reader says.
      </p>

      <h2 id="icons" style={h2}>Icons</h2>
      <p style={note}>
        The default <code>variant=&quot;icon&quot;</code>: a grid of 48px tiles on the canvas color, the chosen one on
        accent tint with an accent ring. Set <code>columns</code> to fit the space; a form uses five, or four on a narrow
        card. Put a visible <code>Label</code> above it, and name the group with <code>label</code>.
      </p>
      <Card style={{ maxWidth: 420 }}>
        <Label style={{ margin: '0 0 8px' }}>Icon</Label>
        <IconChoiceGroup label="Icon" columns={5} options={icons()} value={icon} onChange={setIcon} />
      </Card>

      <h2 id="colors" style={h2}>Colors</h2>
      <p style={note}>
        <code>variant=&quot;swatch&quot;</code>: a wrapping row of 34px squares (the default <code>shape</code>), each filled with its option&apos;s{' '}
        <code>color</code>. The chosen one takes a ring in its own color, set off by a white gap. Pass the palette&apos;s
        CSS variables (<code>themed(hex)</code>), so the swatches follow the theme. In a workout&apos;s icon picker the
        color recolors the icons above it.
      </p>
      <Card elevation="overlay" style={{ maxWidth: 320 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <IconTile>
            <WorkoutGlyph color={themed(color)} />
          </IconTile>
          <Text variant="heading" as="div">
            Upper Push
          </Text>
        </div>
        <Text variant="micro" as="div" tone="slate" style={{ padding: '0 2px 10px' }}>
          ICON
        </Text>
        <IconChoiceGroup label="Workout icon" columns={5} options={icons(color)} value={workoutIcon} onChange={setWorkoutIcon} />
        <Text variant="micro" as="div" tone="slate" style={{ padding: '14px 2px 10px' }}>
          COLOR
        </Text>
        <IconChoiceGroup label="Icon color" variant="swatch" options={swatches} value={color} onChange={setColor} />
      </Card>

      <h2 id="round-swatches" style={h2}>Round swatches</h2>
      <p style={note}>
        <code>shape=&quot;round&quot;</code>, for a color that is itself the setting rather than a tint for something
        else: the app&apos;s color, on Profile. The chosen one shows a tick; give each option a{' '}
        <code>checkColor</code> that reads on its color (surface by default: white in light, the card color in dark). A hairline keeps a pale color off the card.
        Each swatch has a 44px touch target, so a row of them can sit 6px apart.
      </p>
      <Card style={{ maxWidth: 420 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <Text variant="strong" as="div" tone="ink" id="ds-color-label" style={{ flex: '1 1 120px' }}>
            Color
          </Text>
          <IconChoiceGroup
            labelledBy="ds-color-label"
            variant="swatch"
            shape="round"
            style={{ flexWrap: 'nowrap', gap: 6 }}
            options={ACCENT_SWATCHES}
            value={accent}
            onChange={setAccent}
          />
        </div>
      </Card>

      <h2 id="in-a-popover" style={h2}>In a popover</h2>
      <p style={note}>
        <code>onChange</code> gets a second argument, <code>via</code>: <code>&apos;click&apos;</code> for a click, Enter
        or Space, <code>&apos;arrow&apos;</code> for an arrow key. A picker in a popover closes on a click, so a pick
        looks done, but stays open while the arrow keys move through the options. The icons can be any element, like
        this dumbbell turned upright.
      </p>
      <Card elevation="overlay" style={{ maxWidth: 200, padding: 12 }}>
        <IconChoiceGroup
          label="Icon"
          columns={3}
          style={{ gap: 7 }}
          value={icon === 'bike' ? undefined : icon}
          onChange={setIcon}
          options={[
            { value: 'h', label: 'Dumbbell icon', icon: <Dumbbell color="var(--color-accent)" size={20} /> },
            { value: 'v', label: 'Upright dumbbell icon', icon: <Dumbbell color="var(--color-accent)" size={20} style={{ transform: 'rotate(90deg)' }} /> },
            { value: 'd', label: 'Small dumbbell icon', icon: <DumbbellSmall color="var(--color-accent)" /> },
          ]}
        />
      </Card>

      <h2 id="behaviour" style={h2}>Behaviour</h2>
      <p style={note}>
        A radio group. Tab reaches the chosen option (the first, when nothing is chosen) and Tab again leaves the group.
        The left and right arrow keys move the choice one option, wrapping round; in a grid, up and down move a row.
        Home and End go to the first and last. In forced-color modes the chosen option gets a highlight outline, and a
        swatch keeps its color, since the color is the choice.
      </p>
    </DocPage>
  );
}
