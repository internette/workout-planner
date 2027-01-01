// Converting between database columns and the strings and shapes the screens use: the rules are shared with the phone
// app in @moonshot/core/plan/convert. Here, the two that need today's pink get it from the design system.

import { colors } from '@moonshot/design-system/colors';
import type { Exercise } from '@moonshot/core/types';
import * as shared from '@moonshot/core/plan/convert';

export * from '@moonshot/core/plan/convert';

export const iconColorOf = (hex: string | null) => shared.iconColorOf(hex, colors.accent);

export const workoutView = (w: any, exercises: Exercise[]) => shared.workoutView(w, exercises, colors.accent);
