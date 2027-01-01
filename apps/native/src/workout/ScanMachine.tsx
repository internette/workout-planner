import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { PhotoScan } from '@moonshot/core/coach/scanWords';
import { askScan, pickPhoto, shrink } from '../data/scan';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';

// "Scan another machine" in the swap sheet, as the web's (live-workout spec, rule 32; phone-app spec, rule 27): a
// button that opens the photo picker (Take photo or Choose from photos), then the photo with what the coach found in
// it, whose exercises take the suggestions' place. "Back to suggestions" and Remove go back. It needs a connection.

const FALLBACK = 'search the Spellbook';

function Camera({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <Circle cx={12} cy={13.5} r={3.5} />
    </Svg>
  );
}

export function ScanMachine({ scanned, area, online, idToken, onScan }: { scanned: string; area: string | null; online: boolean; idToken: () => Promise<string | null>; onScan: (scan: PhotoScan | null) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const back = () => {
    setPhoto(null);
    setProblem('');
    onScan(null);
    setOpen(false);
  };
  const take = async (from: 'camera' | 'library') => {
    const p = await pickPhoto(from);
    if (p === 'denied') return setProblem('Moonshot can’t use the camera. Choose from photos instead, or allow the camera in your phone’s settings.');
    if (!p) return;
    setPhoto(p.uri);
    setProblem('');
    setBusy(true);
    try {
      const data = await shrink(p).catch(() => null);
      if (!data) return setProblem('Couldn’t open that photo. Try another one.');
      const answer = await askScan(idToken, data, area, FALLBACK);
      if (answer.scan) onScan(answer.scan);
      else setProblem(answer.problem);
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <View style={{ marginTop: t.space[2], alignSelf: 'flex-start' }}>
        <Button variant="outline" size="sm" label="Scan another machine" onPress={() => setOpen(true)} />
      </View>
    );
  return (
    <View style={{ marginTop: t.space[4] }}>
      {photo ? (
        <View style={{ flexDirection: 'row', gap: t.space[3], padding: t.space[3], borderRadius: t.radius.lg, backgroundColor: t.colors.canvas }}>
          <Image source={{ uri: photo }} accessibilityLabel="Your photo of the machine" style={{ width: 88, height: 88, borderRadius: t.radius.md }} />
          <View style={{ flex: 1, gap: t.space[2] }}>
            {busy ? (
              <View accessibilityLiveRegion="polite">
                <Body tone="slate">Looking at your photo…</Body>
              </View>
            ) : scanned ? (
              <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{scanned}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
              <Button variant="outline" size="sm" label="Take another" disabled={busy || !online} onPress={() => take('camera')} />
              <Button variant="quiet" size="sm" label="Remove" onPress={back} />
            </View>
          </View>
        </View>
      ) : (
        <View style={{ alignItems: 'center', gap: t.space[2], padding: t.space[5], borderRadius: t.radius.lg, backgroundColor: t.colors.canvas }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 56, height: 56, borderRadius: t.radius.full, backgroundColor: t.colors.accentTint, alignItems: 'center', justifyContent: 'center' }}>
            <Camera size={26} color={t.colors.accentDeep} />
          </View>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold, textAlign: 'center' }}>
            Take a photo of a free machine
          </Text>
          <Body tone="slate" style={{ textAlign: 'center' }}>The coach suggests exercises for it that work the same muscles.</Body>
          <View style={{ alignSelf: 'stretch', gap: t.space[2], marginTop: t.space[2] }}>
            <Button label="Take photo" disabled={!online} onPress={() => take('camera')} />
            <Button variant="outline" label="Choose from photos" disabled={!online} onPress={() => take('library')} />
          </View>
          {!online ? <Body tone="slate" style={{ textAlign: 'center', fontSize: t.text.sm }}>Needs a connection. You can still search the Spellbook.</Body> : null}
        </View>
      )}
      {!photo ? (
        <View style={{ marginTop: t.space[2], alignSelf: 'flex-start' }}>
          <Button variant="quiet" size="sm" label="Back to suggestions" onPress={back} />
        </View>
      ) : null}
      {problem ? (
        <View accessibilityLiveRegion="polite" style={{ marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.goldTint, borderWidth: 1, borderColor: t.colors.goldDeep }}>
          <Body>{problem}</Body>
        </View>
      ) : null}
    </View>
  );
}
