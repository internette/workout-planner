import { colorGroups } from '../src/colors/tokens';

// The map of the design system: which sections exist and how they are grouped. The landing page and the
// sidebar both read this. A folder in the package's src that is not listed here still shows up on the
// landing page, under "Not yet organised", so nothing gets lost.

export type Category = 'brand' | 'foundations' | 'components';

export interface Section {
  /** The URL segment, and the folder name in the package's src when the section has one of its own. */
  slug: string;
  title: string;
  category: Category;
  description: string;
  /** Headings on the section's page that get their own link in the sidebar. `id` is the heading's id. */
  anchors?: { id: string; title: string }[];
}

export const categories: Record<Category, { title: string; description: string }> = {
  brand: {
    title: 'Brand',
    description: 'The Moonshot logo, and the app’s big moments.',
  },
  foundations: {
    title: 'Foundations',
    description: 'The tokens everything else is built from: color, type and icons.',
  },
  components: {
    title: 'Components',
    description: 'Reusable building blocks, all made from the foundations.',
  },
};

export const sections: Section[] = [
  {
    slug: 'brand',
    title: 'Logo',
    category: 'brand',
    description: 'The lockup, the mark, the favicon, the app icon and the notification badge, at the sizes they’re used.',
    anchors: [
      { id: 'lockup', title: 'Lockup' },
      { id: 'mark', title: 'Mark' },
      { id: 'favicon', title: 'Favicon' },
      { id: 'app-icon', title: 'App icon' },
      { id: 'notification-badge', title: 'Notification badge' },
    ],
  },
  {
    slug: 'status-screen',
    title: 'Loading animation',
    category: 'brand',
    description: 'The mark’s facets lighting up in turn, and the loading screen that shows it.',
    anchors: [
      { id: 'animation', title: 'The animation' },
      { id: 'timing', title: 'How it moves' },
      { id: 'loading-screen', title: 'Loading screen' },
    ],
  },
  {
    slug: 'colors',
    title: 'Colors',
    category: 'foundations',
    description: 'The palette as CSS variables, grouped by role.',
    // One link per color group; the page gives each group heading the same id.
    anchors: [
      ...Object.keys(colorGroups).map((title) => ({ id: title.toLowerCase().replace(/\s+/g, '-'), title })),
      { id: 'effects', title: 'Effects' },
    ],
  },
  {
    slug: 'themes',
    title: 'Themes',
    category: 'foundations',
    description: 'The seven colors (gold and peach are boss loot in the app): pick one to see its light and dark themes side by side.',
    anchors: [{ id: 'light-and-dark', title: 'Light and dark' }],
  },
  {
    slug: 'typography',
    title: 'Typography',
    category: 'foundations',
    description: 'The text styles, by what they are for, and the tokens they are made of.',
    anchors: [
      { id: 'headings', title: 'Headings' },
      { id: 'text', title: 'Text' },
      { id: 'labels-and-numbers', title: 'Labels and numbers' },
      { id: 'eyebrow', title: 'Label over a name' },
      { id: 'marketing', title: 'Marketing' },
      { id: 'color', title: 'Color' },
      { id: 'emphasis', title: 'Emphasis' },
      { id: 'tokens', title: 'Tokens' },
    ],
  },
  {
    slug: 'radii',
    title: 'Radii',
    category: 'foundations',
    description: 'The corner radii, named for what they round.',
    anchors: [{ id: 'scale', title: 'Scale' }],
  },
  {
    slug: 'spacing',
    title: 'Spacing',
    category: 'foundations',
    description: 'Padding and gaps, page measures and breakpoints.',
    anchors: [
      { id: 'scale', title: 'Scale' },
      { id: 'layout', title: 'Layout' },
      { id: 'breakpoints', title: 'Breakpoints' },
    ],
  },
  {
    slug: 'motion',
    title: 'Motion',
    category: 'foundations',
    description: 'How long things take, and how they ease.',
    anchors: [
      { id: 'durations', title: 'Durations' },
      { id: 'easings', title: 'Easings' },
    ],
  },
  {
    slug: 'native',
    title: 'On the phone',
    category: 'foundations',
    description: 'The same tokens for the phone app, as numbers and plain colors.',
    anchors: [
      { id: 'use', title: 'How to use it' },
      { id: 'numbers', title: 'Numbers' },
      { id: 'colors', title: 'Colors' },
    ],
  },
  {
    slug: 'interaction',
    title: 'Interaction',
    category: 'foundations',
    description: 'Hover washes, the one focus ring, tap targets and forced colors.',
    anchors: [
      { id: 'hover', title: 'Hover' },
      { id: 'pressable', title: 'On a control styled inline' },
      { id: 'focus', title: 'Focus' },
      { id: 'tap-targets', title: 'Tap targets' },
      { id: 'screen-readers', title: 'Screen readers' },
      { id: 'forced-colors', title: 'Forced colors' },
    ],
  },
  {
    slug: 'elevation',
    title: 'Elevation',
    category: 'foundations',
    description: 'The shadows the interface casts, and the one glow.',
    anchors: [
      { id: 'steps', title: 'Steps' },
      { id: 'rings', title: 'Rings' },
      { id: 'glow', title: 'Glow' },
    ],
  },
  {
    slug: 'icons',
    title: 'Icons',
    category: 'foundations',
    description: 'Glyphs, sparkles, gems, mood faces and rating stars on a 24×24 canvas.',
    anchors: [
      { id: 'glyphs', title: 'Glyphs' },
      { id: 'decorative', title: 'Decorative' },
      { id: 'mood-faces', title: 'Mood faces' },
      { id: 'rating-stars', title: 'Rating stars' },
    ],
  },
  {
    slug: 'layout',
    title: 'Row and Stack',
    category: 'components',
    description: 'Children side by side or one under another, a step of the spacing scale apart, in place of a hand-written flex box.',
    anchors: [
      { id: 'row', title: 'Row' },
      { id: 'stack', title: 'Stack' },
      { id: 'when', title: 'When to use them' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'buttons',
    title: 'Buttons',
    category: 'components',
    description: 'Button and IconButton: types, ghost, link, sizes and hover states.',
    anchors: [
      { id: 'hierarchy', title: 'Hierarchy' },
      { id: 'types', title: 'Tones' },
      { id: 'with-an-icon', title: 'With an icon' },
      { id: 'glow-and-full-width', title: 'Glow and full width' },
      { id: 'link', title: 'Link' },
      { id: 'disabled', title: 'Disabled' },
      { id: 'icon-buttons', title: 'Icon buttons' },
      { id: 'pressable', title: 'Pressable' },
    ],
  },
  {
    slug: 'card',
    title: 'Card',
    category: 'components',
    description: 'Surfaces, raised or floating, white or in a quiet fill, with steps of padding.',
    anchors: [
      { id: 'padding', title: 'Padding' },
      { id: 'elevation', title: 'Elevation' },
      { id: 'variants', title: 'Variants' },
      { id: 'clickable', title: 'Clickable' },
      { id: 'as-a-list', title: 'As a list' },
      { id: 'as-a-section', title: 'As a section' },
      { id: 'as-a-dialog', title: 'As a dialog' },
    ],
  },
  {
    slug: 'chip',
    title: 'Chip',
    category: 'components',
    description: 'Pills for a fact, a tag, a choice, a status or a count.',
    anchors: [
      { id: 'info', title: 'Info' },
      { id: 'accent', title: 'Accent' },
      { id: 'choice', title: 'Choice' },
      { id: 'on-the-page', title: 'On the page' },
      { id: 'groups', title: 'Groups' },
      { id: 'status', title: 'Status' },
      { id: 'count', title: 'Count' },
      { id: 'sizes', title: 'Sizes' },
    ],
  },
  {
    slug: 'segmented-control',
    title: 'Segmented control',
    category: 'components',
    description: 'A tray of mutually exclusive options, with keyboard support.',
    anchors: [
      { id: 'brand-medium', title: 'Brand, medium' },
      { id: 'brand-small', title: 'Brand, small' },
      { id: 'compact', title: 'Compact' },
      { id: 'quiet', title: 'Quiet' },
      { id: 'full-width', title: 'Full width' },
    ],
  },
  {
    slug: 'stepper',
    title: 'Stepper',
    category: 'components',
    description: '− and + around a number you can also type, in two sizes.',
    anchors: [
      { id: 'large', title: 'Large' },
      { id: 'small', title: 'Small' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'segmented-bar',
    title: 'Segmented bar',
    category: 'components',
    description: 'Parts of a whole as one bar, each as long as its length, such as a program’s blocks.',
    anchors: [
      { id: 'segments', title: 'Segments' },
      { id: 'where-you-are', title: 'Where you are' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'checklist',
    title: 'Checklist',
    category: 'components',
    description: 'A read-only list of things to meet, each marked met, started or not yet, with where you are on it.',
    anchors: [
      { id: 'marks', title: 'Marks' },
      { id: 'plain', title: 'In a card' },
      { id: 'compact', title: 'Compact' },
      { id: 'readiness', title: 'A readiness check' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'status-dot',
    title: 'Status dot',
    category: 'components',
    description: 'Where a day or a session stands, as a small mark, with pips for sets done and step gems for where you are in a wizard.',
    anchors: [
      { id: 'statuses', title: 'Statuses' },
      { id: 'selected', title: 'Selected' },
      { id: 'pips', title: 'Pips' },
      { id: 'step-gems', title: 'Step gems' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'countdown',
    title: 'Countdown',
    category: 'components',
    description: 'A clock running out, as a ring with the time left inside.',
    anchors: [
      { id: 'tones', title: 'Tones' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'progress-bar',
    title: 'Progress bar',
    category: 'components',
    description: 'How far along something is, filling from the left.',
    anchors: [
      { id: 'tracks', title: 'Tracks' },
      { id: 'fills', title: 'Fills' },
      { id: 'filling', title: 'Filling' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'week-strip',
    title: 'Week strip',
    category: 'components',
    description: 'A week at a glance: a tile per day, with an icon on the days that have something on them.',
    anchors: [
      { id: 'days', title: 'Days' },
      { id: 'accessibility', title: 'Accessibility' },
    ],
  },
  {
    slug: 'page-header',
    title: 'Page header',
    category: 'components',
    description: 'The top of every page: Back on an inner page, then the title, with an optional small line, icon and intro.',
    anchors: [
      { id: 'section-pages', title: 'Section pages' },
      { id: 'inner-pages', title: 'Inner pages' },
    ],
  },
  {
    slug: 'list-row',
    title: 'List row',
    category: 'components',
    description: 'A row you press to open or add something: an icon, a title with a muted line, and a chevron.',
    anchors: [
      { id: 'card-rows', title: 'Card rows' },
      { id: 'plain-rows', title: 'Plain rows' },
      { id: 'workout-rows', title: 'Workout rows' },
      { id: 'extras', title: 'Extras' },
    ],
  },
  {
    slug: 'stat',
    title: 'Stat',
    category: 'components',
    description: 'A labelled figure, with an optional unit and note.',
    anchors: [
      { id: 'sizes', title: 'Sizes' },
      { id: 'units-and-notes', title: 'Units and notes' },
      { id: 'in-a-row', title: 'In a row' },
    ],
  },
  {
    slug: 'icon-tile',
    title: 'Icon tile',
    category: 'components',
    description: 'An icon on a tile in the accent tint, such as a workout’s or an exercise’s.',
    anchors: [
      { id: 'sizes', title: 'Sizes' },
      { id: 'flat', title: 'Flat, in a list' },
      { id: 'as-a-button', title: 'As a button' },
    ],
  },
  {
    slug: 'empty-state',
    title: 'Empty state',
    category: 'components',
    description: 'Nothing here yet, and what to do about it.',
    anchors: [
      { id: 'whole-screen', title: 'A whole screen' },
      { id: 'in-a-section', title: 'In a section' },
    ],
  },
  {
    slug: 'photo-picker',
    title: 'Photo picker',
    category: 'components',
    description: 'Take a photo with the camera or choose one, then show it with a way to take another.',
    anchors: [
      { id: 'before', title: 'Before a photo' },
      { id: 'after', title: 'With a photo' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'callout',
    title: 'Callout',
    category: 'components',
    description: 'A tinted strip with a message: news, or a failure to act on.',
    anchors: [
      { id: 'tones', title: 'Tones' },
      { id: 'with-an-action', title: 'With an action' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'checkbox',
    title: 'Checkbox',
    category: 'components',
    description: 'A tick box with its label, as a checkbox or a switch.',
    anchors: [
      { id: 'checkbox', title: 'Checkbox' },
      { id: 'switch', title: 'As a switch' },
      { id: 'tick', title: 'The tick on its own' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'choice-card',
    title: 'Choice card',
    category: 'components',
    description: 'An answer to a question, with what it does: one of several, or several that each turn on and off.',
    anchors: [
      { id: 'single-choice', title: 'Single choice' },
      { id: 'states', title: 'States' },
      { id: 'with-extra-controls', title: 'With extra controls' },
      { id: 'multiple-choice', title: 'Multiple choice' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'radio',
    title: 'Radio group',
    category: 'components',
    description: 'One choice from a short list, stacked.',
    anchors: [
      { id: 'radio-group', title: 'Radio group' },
      { id: 'with-descriptions', title: 'With descriptions' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'icon-choice-group',
    title: 'Icon choice group',
    category: 'components',
    description: 'Pick one icon or color from a set of pictures.',
    anchors: [
      { id: 'icons', title: 'Icons' },
      { id: 'colors', title: 'Colors' },
      { id: 'round-swatches', title: 'Round swatches' },
      { id: 'in-a-popover', title: 'In a popover' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'rating',
    title: 'Rating',
    category: 'components',
    description: 'How a workout felt: a mood and an effort.',
    anchors: [
      { id: 'mood', title: 'Mood' },
      { id: 'effort', title: 'Effort' },
      { id: 'showing-a-rating', title: 'Showing a rating' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'reorderable-list',
    title: 'Reorderable list',
    category: 'components',
    description: 'Rows put in a new order by dragging a grip, or with the arrow keys.',
    anchors: [
      { id: 'example', title: 'Example' },
      { id: 'using-it', title: 'Using it' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'disclosure',
    title: 'Disclosure',
    category: 'components',
    description: 'A row that opens and closes what’s under it, with its chevron.',
  },
  {
    slug: 'dialog',
    title: 'Dialog',
    category: 'components',
    description: 'A modal card over a dimmed page, with focus and Escape handled.',
    anchors: [
      { id: 'confirm', title: 'Confirm' },
      { id: 'with-content', title: 'With content' },
      { id: 'reference-panel', title: 'Reference panel' },
      { id: 'variants', title: 'Sheet and full screen' },
      { id: 'no-title', title: 'Without a title' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'popover',
    title: 'Popover',
    category: 'components',
    description: 'A small floating card anchored to a trigger.',
    anchors: [
      { id: 'anchored', title: 'Anchored' },
      { id: 'centered', title: 'Centred' },
      { id: 'padding', title: 'Padding' },
      { id: 'behaviour', title: 'Behaviour' },
    ],
  },
  {
    slug: 'weekday-toggles',
    title: 'Weekday toggles',
    category: 'components',
    description: 'A week’s days as round on/off buttons: the days a workout goes on.',
    anchors: [{ id: 'example', title: 'Example' }],
  },
  {
    slug: 'form-actions',
    title: 'Form actions',
    category: 'components',
    description: 'A form’s buttons below a divider, and the way to delete what a page is about.',
    anchors: [
      { id: 'form-actions', title: 'Form actions' },
      { id: 'delete-section', title: 'Delete section' },
    ],
  },
  {
    slug: 'text-field',
    title: 'Text field',
    category: 'components',
    description: 'Inputs, text areas, search and their labels, with hints and errors.',
    anchors: [
      { id: 'filled-with-a-label', title: 'Filled, with a label' },
      { id: 'suffix', title: 'Suffix' },
      { id: 'error-and-disabled', title: 'Error and disabled' },
      { id: 'title', title: 'Title' },
      { id: 'bare', title: 'Bare' },
      { id: 'text-area', title: 'Text area' },
      { id: 'search-bar', title: 'Search bar' },
    ],
  },
];

// Ideas for what to build next. These are proposals, not commitments.
export const planned: { title: string; why: string }[] = [
];

