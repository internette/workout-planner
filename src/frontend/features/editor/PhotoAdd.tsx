'use client';
// "From a photo" in Add exercise: take a photo of a piece of equipment and the coach says what it is and which
// exercises it's good for, Spellbook ones first, then new ones. Tick several and add them in one go. Picking the
// equipment from the list does the same from the Spellbook alone: no photo, no coach request, and it works offline.
// The photo is shrunk on the phone, sent once and not kept.
import { useMemo, useState } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Chip, ChipGroup, ChoiceChips } from '@moonshot/design-system/chip';
import { PhotoPicker } from '@moonshot/design-system/photo-picker';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { EQUIPMENT } from '@moonshot/core/constants';
import { addLabel, addNote, ALL, byKit, FIRST_KIT, foundNote, photoList, startArea as firstArea, type PhotoResult } from '@moonshot/core/editor/photo';
import { usePhotoScan } from '@/frontend/shared/usePhotoScan';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

type Result = PhotoResult;
const FIRST = FIRST_KIT;

export function PhotoAdd({ v }: { v: PlannerVals }) {
  const p = v.photoAdd;
  const [result, setResult] = useState<Result | null>(null);
  const [picking, setPicking] = useState(false);
  const [more, setMore] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [area, setArea] = useState<string>(ALL);
  const scanner = usePhotoScan((scan) => show({ ...scan, fromPhoto: true }), 'pick it from the list');
  const { photo, busy, problem, setProblem, left, online } = scanner;

  // Results start on the workout's first area, when anything found trains it.
  const startArea = (list: Result['exercises']) => firstArea(p.areas, list);
  const show = (r: Result) => {
    setResult(r);
    setTicked([]);
    setArea(startArea(r.exercises));
    setPicking(false);
  };

  const read = (file: File) => {
    setResult(null);
    scanner.read(file, p.areas[0] ?? null);
  };

  // Picking equipment by hand: the Spellbook exercises that use it.
  const pick = (kit: string) => {
    const r = byKit(p.addable(), kit);
    setProblem(r.problem);
    show(r.result);
  };

  const remove = () => {
    scanner.reset();
    setResult(null);
  };

  // Ones added since leave the list (they're in the workout now).
  // A Spellbook one says its sets and weight, as in the Spellbook list.
  const view = useMemo(() => (result ? photoList(result, p.addable(), p.list, area) : null), [result, p, area]);
  const open = view ? view.open : [];
  const areas = view ? view.areas : [];
  const groups = view ? view.groups : [];
  const chosen = open.filter((x) => ticked.includes(x.name));
  const anyNew = chosen.some((x) => !x.known);

  const add = () => {
    p.add(chosen);
    setTicked([]);
  };

  const equipmentChips = (
    <div style={{ marginTop: 'var(--space-5)' }}>
      <SectionLabel list as="h3" label={result ? 'Pick the equipment' : 'Or pick what you’ve got'} />
      <ChipGroup label="Equipment">
        {(more ? EQUIPMENT : FIRST).map((kit) => (
          <Chip key={kit} tone="choice" selected={!result?.fromPhoto && result?.equipment[0] === kit} onClick={() => pick(kit)}>
            {kit}
          </Chip>
        ))}
        {more ? null : (
          <Chip tone="choice" onClick={() => setMore(true)}>
            More…
          </Chip>
        )}
      </ChipGroup>
      <Text variant="small" tone="slate" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
        Picking needs no photo and uses no coach request.
      </Text>
    </div>
  );

  const found = result ? (
    <>
      <Text variant="subheading" as="p" style={{ margin: 0 }}>
        {result.equipment.join(' and ')}
      </Text>
      {result.what ? (
        <Text variant="small" tone="slate" as="p" style={{ margin: 0 }}>
          {result.what}
        </Text>
      ) : null}
      <Button tone="secondary" variant="link" size="xs" onClick={() => setPicking(!picking)} aria-expanded={picking}>
        Not it? Change
      </Button>
    </>
  ) : busy ? (
    <Text variant="body" tone="slate" as="p" style={{ margin: 0 }} role="status">
      Looking at your photo…
    </Text>
  ) : null;

  return (
    <div style={{ marginTop: 'var(--space-5)' }}>
      {photo || (result && !result.fromPhoto) ? (
        photo ? (
          <PhotoPicker
            title="Take a photo of the equipment"
            photo={photo}
            photoAlt="Your photo of the equipment"
            onPick={read}
            onRemove={remove}
            disabled={busy || !online}
          >
            {found}
          </PhotoPicker>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)' }}>
            <div style={{ flex: '1 1 auto' }}>{found}</div>
            <Button tone="neutral" variant="ghost" size="sm" onClick={remove}>
              Start over
            </Button>
          </div>
        )
      ) : (
        <PhotoPicker
          title="Take a photo of the equipment"
          description="A machine, rack, bench or weights. Keep people out of the shot."
          onPick={read}
          disabled={!online}
          note={online ? null : 'Needs a connection. You can still pick the equipment below.'}
        />
      )}

      {problem ? (
        <Callout tone="warning" role="status" style={{ marginTop: 'var(--space-4)' }}>
          {problem}
        </Callout>
      ) : null}

      {!busy && (!result || picking || problem) ? equipmentChips : null}

      {result && open.length ? (
        <div style={{ marginTop: 'var(--space-5)' }}>
          {areas.length ? (
            <ChoiceChips label="Show exercises for" size="sm" options={areas.map((a) => ({ value: a, label: a }))} value={area} onChange={setArea} />
          ) : null}
          {groups.map((g) => (
            <div key={g.label} style={{ marginTop: 'var(--space-4)' }}>
              <SectionLabel list as="h3" label={g.label} note={String(g.items.length)} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                {g.items.map((x) => (
                  <Checkbox
                    key={x.name}
                    checked={ticked.includes(x.name)}
                    onChange={(on) => setTicked((t) => (on ? t.concat(x.name) : t.filter((n) => n !== x.name)))}
                    description={foundNote(x)}
                  >
                    {x.name}
                    {x.known ? null : (
                      <Chip tone="soft" size="2xs" style={{ marginLeft: 'var(--space-2)' }}>
                        New
                      </Chip>
                    )}
                  </Checkbox>
                ))}
              </div>
            </div>
          ))}
          <div style={{ marginTop: 'var(--space-5)' }}>
            <Button tone="primary" size="lg" fullWidth disabled={!chosen.length} onClick={add}>
              {addLabel(chosen.length, p.workoutName)}
            </Button>
            <Text variant="small" tone="slate" as="p" style={{ margin: 'var(--space-2) 0 0', textAlign: 'center' }}>
              {addNote(anyNew, left)}
            </Text>
          </div>
        </div>
      ) : null}
      {view?.allIn ? (
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-4) 0 0' }}>
          Everything found is in this workout now.
        </Text>
      ) : null}
    </div>
  );
}
