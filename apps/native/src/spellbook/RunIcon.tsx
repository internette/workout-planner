import { View } from 'react-native';
import { useTheme } from '../ui/theme';
import { useIconColor, WorkoutIcon } from '../ui/WorkoutIcon';

/** A program's icon on its tile, as the web's ListRow draws a row's icon: its first workout's icon, in that workout's color. */
export function RunIcon({ icon, color, size = 44 }: { icon: string; color: string | null; size?: number }) {
  const t = useTheme();
  const draw = useIconColor(color);
  return (
    <View style={{ width: size, height: size, borderRadius: t.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.accentTint }}>
      <WorkoutIcon name={icon} color={draw} size={size > 30 ? 22 : 16} />
    </View>
  );
}
