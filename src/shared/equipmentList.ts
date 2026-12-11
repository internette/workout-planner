// What an exercise can need, in groups, in the order the app lists them. An exercise with none is bodyweight. Shared
// so the server can hold Claude to the same list when it reads a photo of equipment.
export const EQUIPMENT_GROUPS: { label: string; items: string[] }[] = [
  { label: 'Free weights', items: ['Dumbbells', 'Barbell', 'EZ bar', 'Kettlebell', 'Weight plate'] },
  { label: 'Stations', items: ['Cable machine', 'Lat pulldown / row', 'Pull-up bar', 'Squat rack', 'Glute-ham developer'] },
  { label: 'Machines', items: ['Leg press', 'Leg extension / curl', 'Chest press', 'Pec deck', 'Shoulder press', 'Preacher curl'] },
  { label: 'Other', items: ['Bench', 'Plyo box', 'Resistance band', 'Stability ball'] },
];
export const EQUIPMENT = EQUIPMENT_GROUPS.flatMap((g) => g.items);

// The body regions an exercise can target. A workout's own target areas are the union of its exercises'.
export const TARGET_AREAS = ['Core', 'Arms', 'Back', 'Legs', 'Chest', 'Shoulders'];
