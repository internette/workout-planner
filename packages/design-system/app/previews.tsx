'use client';

import { EmptyState } from '../src/empty-state';
import { PhotoPicker } from '../src/photo-picker';
import { Button } from '../src/buttons';
import { Callout } from '../src/callout';
import { Card } from '../src/card';
import { Checkbox } from '../src/checkbox';
import { Checklist } from '../src/checklist';
import { Chip } from '../src/chip';
import { colors } from '../src/colors';
import { Bike, Calendar, Check, Dumbbell, DumbbellSmall, DumbbellUpright, Gem, Sparkle } from '../src/icons';
import { IconChoiceGroup } from '../src/icon-choice-group';
import { IconTile } from '../src/icon-tile';
import { ChoiceCard, ChoiceGroup } from '../src/choice-card';
import { RadioGroup } from '../src/radio';
import { ProgressBar } from '../src/progress-bar';
import { SegmentedBar } from '../src/segmented-bar';
import { WeekStrip } from '../src/week-strip';
import { StarRating } from '../src/rating';
import { ReorderableList } from '../src/reorderable-list';
import { SegmentedControl } from '../src/segmented-control';
import { Stat } from '../src/stat';
import { TextField } from '../src/text-field';
import { Text } from '../src/typography';
import { Lockup, Mark } from '../src/brand';

const noop = () => undefined;

// A small live sample of each section, shown on the overview page.
export function Preview({ slug }: { slug: string }) {
  switch (slug) {
    case 'logo':
      return <Lockup height={34} />;
    case 'loading':
      return <Mark size={56} animate />;
    case 'colors':
      return (
        <>
          {(['pink', 'periwinkle', 'teal', 'coral', 'slate'] as const).map((name) => (
            <span
              key={name}
              style={{ width: 24, height: 24, borderRadius: '50%', background: colors[name], boxShadow: '0 0 0 2px var(--color-surface)' }}
            />
          ))}
        </>
      );
    case 'themes':
      return (
        <>
          {(['pink', 'teal', 'periwinkle', 'slate', 'coral'] as const).map((a, i) => (
            <span
              key={a}
              data-theme={i % 2 ? 'dark' : 'light'}
              data-accent={a === 'pink' ? undefined : a}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 'var(--radius-sm)', background: 'var(--color-canvas)', boxShadow: 'inset 0 0 0 1px var(--color-line)' }}
            >
              <span style={{ width: 16, height: 16, borderRadius: 'var(--radius-full)', background: 'var(--color-accent)' }} />
            </span>
          ))}
        </>
      );
    case 'typography':
      return (
        <>
          <Text variant="display" tone="ink">
            Aa
          </Text>
          <Text variant="body" tone="muted">
            The city is quiet
          </Text>
        </>
      );
    case 'icons':
      return (
        <>
          <Calendar size={24} color="var(--color-muted)" />
          <Dumbbell size={24} color="var(--color-accent)" />
          <Bike size={24} color="var(--color-periwinkle)" />
          <Check size={24} color="var(--color-ink)" strokeWidth={2.4} />
          <Sparkle size={22} color={colors.teal} glow={5} />
        </>
      );
    case 'buttons':
      return (
        <>
          <Button tone="primary" size="sm">
            Save
          </Button>
          <Button tone="neutral" variant="ghost" size="sm">
            Cancel
          </Button>
        </>
      );
    case 'card':
      return (
        <Card pad="sm" style={{ width: 180 }}>
          <Text variant="subheading" tone="ink" as="div">
            Upper Body Push
          </Text>
          <Text variant="body" tone="muted" as="div">
            3 exercises · ~50 min
          </Text>
        </Card>
      );
    case 'chip':
      return (
        <>
          <Chip>Legs</Chip>
          <Chip tone="choice" selected>
            Tempo
          </Chip>
          <Chip tone="choice">Core</Chip>
        </>
      );
    case 'segmented-control':
      return (
        <SegmentedControl
          label="Example"
          size="sm"
          options={[
            { value: 'Day', label: 'Day' },
            { value: 'Week', label: 'Week' },
            { value: 'Month', label: 'Month' },
          ]}
          value="Week"
          onChange={noop}
        />
      );
    case 'elevation':
      return (
        <>
          {(['hairline', 'raised', 'overlay'] as const).map((name) => (
            <span key={name} style={{ width: 44, height: 44, borderRadius: 'var(--radius-sm)', background: 'var(--color-surface)', boxShadow: `var(--elevation-${name})` }} />
          ))}
        </>
      );
    case 'radii':
      return (
        <>
          {(['xs', 'sm', 'md', 'lg', 'xl', 'full'] as const).map((name) => (
            <span
              key={name}
              style={{ width: 32, height: 32, background: 'var(--color-accent-tint)', boxShadow: 'inset 0 0 0 2px var(--color-accent)', borderRadius: `var(--radius-${name})` }}
            />
          ))}
        </>
      );
    case 'spacing':
      return (
        <span style={{ display: 'flex', alignItems: 'flex-end', gap: 'var(--space-2)' }}>
          {[1, 2, 3, 4, 5, 6, 7].map((step) => (
            <span key={step} style={{ width: `var(--space-${step})`, height: `var(--space-${step})`, borderRadius: 'var(--radius-xs)', background: 'var(--color-periwinkle)' }} />
          ))}
        </span>
      );
    case 'motion':
      return (
        <>
          <Button tone="neutral" variant="ghost" size="sm">
            0.15s
          </Button>
          <Button tone="primary" size="sm">
            ease
          </Button>
        </>
      );
    case 'interaction':
      return (
        <>
          <span style={{ width: 40, height: 32, borderRadius: 'var(--radius-sm)', background: 'var(--hover-neutral)', boxShadow: 'inset 0 0 0 1px var(--color-outline)' }} />
          <span style={{ width: 40, height: 32, borderRadius: 'var(--radius-sm)', background: 'var(--color-surface)', outline: 'var(--focus-ring)', outlineOffset: 'var(--focus-offset)' }} />
        </>
      );
    case 'segmented-bar':
      return (
        <div style={{ width: 210 }}>
          <SegmentedBar segments={[{ name: 'Build', length: 3 }, { name: 'Deload', length: 1 }, { name: 'Peak', length: 4 }]} unit={{ one: 'week', other: 'weeks' }} at={1.5} />
        </div>
      );
    case 'week-strip':
      return (
        <div style={{ width: 210 }}>
          <WeekStrip
            days={['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((letter, i) => ({
              letter,
              label: letter,
              icon: i % 2 ? (i === 3 ? <DumbbellUpright color="var(--color-accent)" size={14} /> : <Dumbbell color="var(--color-accent)" size={14} />) : undefined,
            }))}
          />
        </div>
      );
    case 'checklist':
      return (
        <div style={{ width: 210 }}>
          <Checklist
            variant="compact"
            items={[
              { id: 'a', state: 'met', title: 'Dead hang, 30 sec' },
              { id: 'b', state: 'part', title: 'Hollow hold, 30 sec' },
              { id: 'c', state: 'open', title: 'Wall sit, 90 sec' },
            ]}
          />
        </div>
      );
    case 'progress-bar':
      return (
        <div style={{ width: 190, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <ProgressBar value={75} track="tint" />
          <ProgressBar value={40} />
        </div>
      );
    case 'stat':
      return (
        <div style={{ display: 'flex', gap: 22 }}>
          <Stat size="lg" label="SETS × REPS" value="4 × 8" />
          <Stat size="lg" label="WEIGHT" value="95 lb" />
        </div>
      );
    case 'icon-tile':
      return (
        <>
          <IconTile>
            <Dumbbell size={22} color="var(--color-accent)" />
          </IconTile>
          <IconTile size="sm">
            <Bike size={20} color="var(--color-accent)" />
          </IconTile>
        </>
      );
    case 'empty-state':
      return (
        <div style={{ width: 210, transform: 'scale(.8)', transformOrigin: 'top center', marginBottom: -30 }}>
          <EmptyState size="md" panel icon={<Gem size={32} />} title="Still charging" />
        </div>
      );
    case 'photo-picker':
      return (
        <div style={{ width: 210, transform: 'scale(.8)', transformOrigin: 'top center', marginBottom: -50 }}>
          <PhotoPicker title="Take a photo" onPick={() => {}} />
        </div>
      );
    case 'callout':
      return (
        <div style={{ width: 210 }}>
          <Callout tone="success" icon={<Check color="var(--color-accent-deep)" strokeWidth={2.4} size={14} />}>
            Plan added.
          </Callout>
        </div>
      );
    case 'checkbox':
      return (
        <div style={{ width: 200 }}>
          <Checkbox checked onChange={noop}>
            Repeat weekly
          </Checkbox>
        </div>
      );
    case 'icon-choice-group':
      return (
        <div style={{ width: 200, padding: 10, background: 'var(--color-surface)', borderRadius: 'var(--radius-md)' }}>
          <IconChoiceGroup
            label="Example"
            columns={4}
            value="h"
            onChange={noop}
            options={([
              ['h', Dumbbell],
              ['v', DumbbellUpright],
              ['d', DumbbellSmall],
              ['bike', Bike],
            ] as const).map(([name, Glyph]) => ({
              value: name,
              label: name,
              icon: <Glyph color="var(--color-accent)" />,
            }))}
          />
        </div>
      );
    case 'rating':
      return <StarRating label="Example" value={4} onChange={noop} size={28} />;
    case 'reorderable-list':
      return (
        <div style={{ width: 200 }}>
          <ReorderableList
            items={['Bench Press', 'Push-up']}
            getKey={(x) => x}
            handleLabel={(x) => 'Move ' + x}
            onMove={noop}
            gap={6}
            renderItem={(x, _, handle) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', background: 'var(--color-surface)', borderRadius: 'var(--radius-md)' }}>
                {handle}
                <Text variant="body" weight="semibold">
                  {x}
                </Text>
              </div>
            )}
          />
        </div>
      );
    case 'choice-card':
      return (
        <div style={{ width: 210 }}>
          <ChoiceGroup label="Example">
            <ChoiceCard name="preview" value="a" checked onChange={noop} title="Update this workout" />
            <ChoiceCard name="preview" value="b" checked={false} onChange={noop} title="Save as a new workout" />
          </ChoiceGroup>
        </div>
      );
    case 'radio':
      return (
        <div style={{ width: 200 }}>
          <RadioGroup
            label="When you leave"
            value="run"
            onChange={noop}
            options={[
              { value: 'ask', label: 'Ask me' },
              { value: 'run', label: 'Keep running' },
            ]}
          />
        </div>
      );
    case 'dialog':
      return (
        <Card pad="sm" elevation="overlay" style={{ width: 190 }}>
          <Text variant="subheading" tone="ink" as="div">
            Delete this workout?
          </Text>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 10 }}>
            <Button tone="neutral" variant="ghost" size="sm">
              Keep it
            </Button>
            <Button tone="danger" size="sm">
              Delete
            </Button>
          </div>
        </Card>
      );
    case 'popover':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
          <Chip icon={<Calendar color="var(--color-muted)" size={15} />}>Thu, Sep 17</Chip>
          <Card pad="xs" elevation="overlay" style={{ width: 150 }}>
            <Text variant="body" tone="muted">
              Floats under it
            </Text>
          </Card>
        </div>
      );
    case 'text-field':
      return (
        <Card pad="xs" style={{ width: 190 }}>
          <TextField aria-label="Weight" placeholder="45 lb" readOnly />
        </Card>
      );
    default:
      return null;
  }
}
