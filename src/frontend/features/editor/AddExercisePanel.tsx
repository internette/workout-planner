import { FormActions } from '@moonshot/design-system/form-actions';
import { SearchBar } from '@moonshot/design-system/text-field';
import { Button, IconButton, Pressable } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Check, ChevronRight, Plus } from '@moonshot/design-system/icons';
import { SegmentedControl } from '@moonshot/design-system/segmented-control';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { ExerciseFields } from '@/frontend/components/ExerciseFields';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Adding an exercise to the workout: one from the Spellbook, or a new one. */
export function AddExercisePanel({ v }: { v: PlannerVals }) {
  return (
    <Card elevation="overlay" id="add-exercise" data-add-exercise-panel style={{ marginTop: 'var(--space-4)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-3)' }}>
        <Text variant="subheading">Add exercise</Text>
        <SegmentedControl
          label="Add exercise from"
          size="sm"
          tone="quiet"
          compact
          options={[
            { value: 'lib', label: 'From Spellbook' },
            { value: 'new', label: 'Create new' },
          ]}
          value={v.addMode}
          onChange={v.setAddMode}
          style={{ marginLeft: 'auto' }}
        />
      </div>
      {/* What was just added: its rows join the list above, usually out of sight. (Read out by the planner's own
          status line, so not a live region here too.) */}
      {v.addNote ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
          <Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} />
          <Text variant="body" weight="medium" style={{ color: 'var(--color-accent-deep)' }}>
            {v.addNote}
          </Text>
        </div>
      ) : null}
      {v.addLib ? (
        <>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <SearchBar
              inset
              value={v.pickQuery ?? ''}
              onChange={v.setPickQuery}
              placeholder="Search exercises"
              onClear={v.clearPickQuery}
              status={v.libraryAnnounce}
            />
          </div>
          {v.libraryFilterNote || v.libraryCanNarrow ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-1) var(--space-2)', marginTop: 'var(--space-2)' }}>
              {v.libraryFilterNote ? (
                <>
                  <Text variant="body" tone="muted">
                    {v.libraryFilterNote}
                  </Text>
                  <Button tone="secondary" variant="ghost" size="xs" onClick={v.libraryShowAll}>
                    Show all
                  </Button>
                </>
              ) : (
                <Button tone="secondary" variant="ghost" size="xs" onClick={v.libraryNarrow}>
                  {v.libraryNarrowLabel}
                </Button>
              )}
            </div>
          ) : null}
        </>
      ) : null}
      {v.addLib ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
            marginTop: 'var(--space-5)',
          }}
        >
          {/* Your own exercises first, then the built-in ones, each a list of compact rows: the row opens the exercise,
              the round + adds it. */}
          {[
            { label: 'Your exercises', items: (v.library ?? []).filter((l) => !l.builtin) },
            { label: 'Built-in', items: (v.library ?? []).filter((l) => l.builtin) },
          ]
            .filter((g) => g.items.length)
            .map((g) => (
              <div key={g.label}>
                <SectionLabel list label={g.label} note={String(g.items.length)} />
                <div style={{ borderRadius: 'var(--radius-md)', background: 'var(--color-canvas)', padding: '0 var(--space-1) 0 var(--space-3)' }}>
                  {g.items.map((l, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', borderTop: i ? '1px solid var(--color-line)' : 'none' }}>
                      <Pressable
                        onClick={l?.open ?? undefined}
                        disabled={!l?.open}
                        aria-label={'View details for ' + l?.name}
                        style={{ flex: '1', minWidth: '0', minHeight: '52px', padding: 'var(--space-2) 0', cursor: l?.open ? 'pointer' : 'default'}}
                      >
                        <Text variant="strong" weight="semibold" tone="ink" style={{ display: 'block' }}>
                          {l?.name}
                        </Text>
                        <Text variant="body" tone="muted" style={{ display: 'block' }}>
                          {l?.detail}
                        </Text>
                      </Pressable>
                      <Pressable
                        onClick={l?.add}
                        aria-label={l?.addAria}
                        style={{ flex: 'none', width: '44px', height: '44px', display: 'grid', placeItems: 'center', borderRadius: 'var(--radius-full)' }}
                      >
                        <span style={{ width: '32px', height: '32px', display: 'grid', placeItems: 'center', borderRadius: 'var(--radius-full)', background: 'var(--color-accent-tint)' }}>
                          <Plus color="var(--color-accent-deep)" strokeWidth={2.6} size={16} />
                        </span>
                      </Pressable>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          {v.libraryEmpty ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {v.libraryEmptyNote}
            </Text>
          ) : null}
          {v.createFromSearch ? (
            <Button tone="secondary" size="md" onClick={v.createFromSearch.go} style={{ alignSelf: 'flex-start', marginTop: 'var(--space-1)' }}>
              <Plus color="var(--color-accent-deep)" strokeWidth={2.4} size={16} />
              {v.createFromSearch.label}
            </Button>
          ) : null}
          {v.libraryMore ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {v.libraryMore}
            </Text>
          ) : null}
          <Button
            tone="secondary"
            variant="ghost"
            size="sm"
            onClick={v.browseArsenal}
            style={{ marginTop: 'var(--space-1)' }}
          >
            Browse the full Spellbook
            <ChevronRight color="var(--color-accent-deep)" strokeWidth={2.2} size={14} />
          </Button>
        </div>
      ) : null}
      {v.addNew ? (
        <div style={{ marginTop: 'var(--space-5)' }}>
          <ExerciseFields
            name={v.draftName ?? ''}
            onName={v.setName}
            nameError={v.draftNameError}
            sets={v.draftSets ?? ''}
            reps={v.draftReps ?? ''}
            weight={v.draftWeight ?? ''}
            rest={v.draftRest ?? ''}
            onSets={v.setSets}
            onReps={v.setReps}
            time={v.draftTime}
            onWeight={v.setWeight}
            band={v.draftBand}
            weighted={v.draftWeighted}
            onRest={v.setRest}
            areas={v.draftAreas ?? []}
            muscles={v.draftMuscles}
            equipment={v.draftEquipment ? { id: 'picker-new-equipment', open: v.draftEquipment.open, onToggle: v.draftEquipment.toggle, summary: v.draftEquipment.summary, groups: v.draftEquipment.groups } : null}
            icon={v.iconGrid}
          />
          {/* Done one side at a time: it goes in twice, as Left and Right. Guessed from the name until switched. */}
          <div style={{ marginTop: 'var(--space-4)' }}>
            <Checkbox
              switch
              checked={!!v.draftSided}
              onChange={v.setDraftSided}
              description={v.draftSided ? 'Goes in twice, once for the left side and once for the right.' : 'Goes in once.'}
            >
              Each side
            </Checkbox>
          </div>
        </div>
      ) : null}
      <FormActions compact>
        {v.addNew && v.draftHint ? (
          <Text variant="body" tone="muted" as="p" style={{ margin: '0 auto 0 0', flex: '1 1 200px' }}>
            {v.draftHint}
          </Text>
        ) : null}
        <Button tone="neutral" variant="ghost" size="lg" onClick={v.closeAdd}>
          Close
        </Button>
        {v.addNew ? (
          <Button
            tone="primary"
            size="lg"
            disabled={v.commitDisabled}
            onClick={v.commitNew}
          >
            Add to workout
          </Button>
        ) : null}
      </FormActions>
    </Card>
  );
}
