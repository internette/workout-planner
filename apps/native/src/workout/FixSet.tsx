import { Text, View } from 'react-native';
import type { Exercise } from '@moonshot/core/types';
import type { LiveState } from '@moonshot/core/session/live';
import { fixView, stepIn } from '@moonshot/core/session/sheet';
import { weightStep } from '@moonshot/core/weightSteps';
import { Button } from '../ui/Button';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';

// Change on the set just done, opened in the card as the web has it (rule 21): "Bench Press · set 1", its weight and
// reps, then Cancel or Save set. It changes that one set only.

export interface FixDraft {
  name: string;
  index: number;
  w: string;
  r: string;
}

export function FixSet({ s, list, f, setF, onCancel, onSave }: { s: LiveState; list: Exercise[]; f: FixDraft; setF: (f: FixDraft) => void; onCancel: () => void; onSave: () => void }) {
  const t = useTheme();
  const v = fixView(s, list, f.name, f.index, f.w, f.r);
  const e = list.find((x) => x.name === f.name);
  if (!v || !e) return null;
  const lb = weightStep(e);
  const bump = (key: 'w' | 'r', dir: 1 | -1) => setF({ ...f, [key]: stepIn({ name: f.name, w: f.w, r: f.r, sets: '', rest: '', t: '', more: false, both: false, later: false, fix: null }, e, 0, key, dir)[key] });
  return (
    <View accessibilityLabel="Change set" style={{ marginTop: t.space[4], paddingTop: t.space[4], borderTopWidth: 1, borderTopColor: t.colors.line }}>
      <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{v.title}</Text>
      {v.weight ? <StepperRow label="Weight" unit="lb" decimal value={f.w} onChange={(x) => setF({ ...f, w: x.replace(/[^0-9.]/g, '') })} onLess={() => bump('w', -1)} onMore={() => bump('w', 1)} lessAria={lb + ' lb lighter'} moreAria={lb + ' lb heavier'} /> : null}
      {v.reps ? <StepperRow label="Reps" value={f.r} onChange={(x) => setF({ ...f, r: x.replace(/[^0-9]/g, '') })} onLess={() => bump('r', -1)} onMore={() => bump('r', 1)} lessAria="One rep fewer" moreAria="One rep more" /> : null}
      {v.check ? (
        <View style={{ marginTop: t.space[4], backgroundColor: t.colors.canvas, borderColor: t.colors.outline, borderWidth: 1, borderRadius: t.radius.md, padding: t.space[3] }}>
          <Body>{v.check}</Body>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[4] }}>
        <Button variant="quiet" label="Cancel" onPress={onCancel} />
        <View style={{ flex: 1 }}>
          <Button variant="outline" label="Save set" onPress={onSave} />
        </View>
      </View>
    </View>
  );
}
