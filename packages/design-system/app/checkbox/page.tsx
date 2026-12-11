'use client';

import { useState } from 'react';
import { Checkbox, Tick, TickButton } from '../../src/checkbox';
import { DocPage, h2, note } from '../docs';

const panel: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 18, padding: 22, background: 'var(--color-surface)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--elevation-raised)', maxWidth: 460 };

export default function CheckboxPage() {
  const [tick, setTick] = useState(true);
  const [done, setDone] = useState(false);
  const [remember, setRemember] = useState(false);
  const [follow, setFollow] = useState(true);

  return (
    <DocPage title="Checkbox">
      <p style={{ ...note, marginTop: 8 }}>
        A tick box with its label. Import it from <code>@moonshot/design-system/checkbox</code>. The parent owns{' '}
        <code>checked</code>; the label is its children, written as a sentence that says what ticking it means.
      </p>

      <h2 id="checkbox" style={h2}>Checkbox</h2>
      <p style={note}>For an option in a form. Unchecked is a white box with a quiet outline; checked is the accent with a white tick.</p>
      <div style={panel}>
        <Checkbox checked={tick} onChange={setTick}>Repeat this workout every week for 12 weeks.</Checkbox>
        <Checkbox checked={remember} onChange={setRemember}>Remember my choice on this device.</Checkbox>
        <Checkbox checked disabled onChange={() => undefined}>A ticked box that cannot be changed.</Checkbox>
      </div>

      <h2 id="switch" style={h2}>As a switch</h2>
      <p style={note}>
        Pass <code>switch</code> for a setting that takes effect, rather than a field that is submitted. It looks the
        same, but a screen reader announces it as &quot;on&quot; or &quot;off&quot;. Inside an{' '}
        <code>ChoiceCard</code> it needs no heading of its own, because its position under the selected option says
        what it belongs to.
      </p>
      <div style={panel}>
        <Checkbox switch checked={follow} onChange={setFollow}>
          Also update 2 upcoming sessions of “Upper Body Push”. Completed sessions never change.
        </Checkbox>
      </div>

      <h2 id="description" style={h2}>With a description</h2>
      <p style={note}>
        Pass <code>description</code> for a line more: what it does, or what it costs. It sits under the label, lined
        up with its text, and a screen reader reads it with the box. Only the label is the press target.
      </p>
      <div style={panel}>
        <Checkbox switch checked={follow} onChange={setFollow} description="From Start until you finish, paused or not.">
          Keep the screen on during a workout
        </Checkbox>
      </div>

      <h2 id="tick" style={h2}>The tick on its own</h2>
      <p style={note}>
        <code>Tick</code> is the box itself, drawn only: sm (20px) is the Checkbox&apos;s, md (24px) sits at the end of
        a ChoiceCard with <code>multiple</code>, and lg (34px) is <code>TickButton</code>&apos;s: the tick as a button of its own, such as ticking an exercise off in a session. Give it the <code>label</code> a screen reader says; it says whether it&apos;s on with <code>aria-pressed</code>.
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Tick on={false} /> <Tick on /> <Tick on={false} size="md" /> <Tick on size="md" /> <Tick on={false} size="lg" /> <Tick on size="lg" />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 12, width: 120 }}>
        <TickButton on={done} onToggle={() => setDone(!done)} label="Mark Bench Press done" />
      </div>

      <h2 id="behaviour" style={h2}>Behaviour</h2>
      <ul style={{ ...note, paddingLeft: 20 }}>
        <li>It is a native checkbox underneath, so Space toggles it and it joins forms and label clicks as usual.</li>
        <li>A press anywhere on the box or the label toggles it. The whole row is the target, not only the 20 px box.</li>
        <li>Keyboard focus draws a 2 px accent ring around the box.</li>
        <li>The box uses the outline color. If that outline is later darkened for contrast, this component follows.</li>
      </ul>
    </DocPage>
  );
}
