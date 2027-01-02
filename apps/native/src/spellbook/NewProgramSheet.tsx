import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { WEB_URL } from '../api';
import { usePlanContext } from '../data/PlanContext';
import { programEdit } from '../data/programEdit';
import { Button } from '../ui/Button';
import { ListRow } from '../ui/ListRow';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';

/**
 * New program (coach spec, Where you find it): "How do you want to build it?". Build it yourself makes an empty program
 * and opens it in the editor; the coach's wizard is still the web app's. From the Spellbook's + New and Your programs'
 * Add a program picker.
 */
export function NewProgramSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const { session, reload } = usePlanContext();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const buildYourself = async () => {
    if (busy) return;
    setBusy(true);
    setProblem('');
    const r = await programEdit(session.idToken, { do: 'new' });
    if (r?.id) await reload();
    setBusy(false);
    if (!r?.id) return setProblem('This needs a connection. Try again when you have signal.');
    onClose();
    router.push({ pathname: '/program-edit', params: { id: r.id } });
  };
  return (
    <Sheet open={open} onClose={onClose} title="How do you want to build it?">
      <View style={{ gap: t.space[2] }}>
        <ListRow variant="plain" title="Build with the coach" meta="Answer a few questions. The coach writes it, you look it over." onPress={() => { onClose(); void Linking.openURL(WEB_URL + '/spellbook'); }} />
        <ListRow variant="plain" title="Build it yourself" meta="Start empty and pick the workouts for each day." onPress={() => void buildYourself()} />
      </View>
      {problem ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>{problem}</Text> : null}
      <View style={{ marginTop: t.space[4] }}>
        <Button variant="quiet" label="Cancel" onPress={onClose} />
      </View>
    </Sheet>
  );
}
