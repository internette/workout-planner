'use client';

import { useState } from 'react';
import { Card } from '../../src/card';
import { Label, SearchBar, TextArea, TextField } from '../../src/text-field';
import { Search } from '../../src/icons';
import { DocPage, h2, note } from '../docs';

const row: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 12 };

export default function TextFieldPage() {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('Upper Body Push');
  const [query, setQuery] = useState('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');

  return (
    <DocPage title="Text field">
      <p style={{ ...note, marginTop: 8 }}>
        <code>TextField</code>, <code>TextArea</code> and <code>Label</code> from{' '}
        <code>@moonshot/design-system/text-field</code>. Pass any normal input props (<code>value</code>,{' '}
        <code>onChange</code>, <code>inputMode</code>, <code>placeholder</code>, and so on).
      </p>

      <h2 id="filled-with-a-label" style={h2}>Filled, with a label</h2>
      <p style={note}>
        The default. <code>label</code> wraps the field in a <code>&lt;label&gt;</code> and shows the caption above it;
        write it in normal case, it is uppercased for you. <code>labelNote</code> adds a quieter aside such as a unit.
      </p>
      <Card>
        <div style={row}>
          <TextField label="Sets" placeholder="3" inputMode="numeric" containerStyle={{ flex: '1 1 90px' }} />
          <TextField label="Reps" placeholder="10" inputMode="numeric" containerStyle={{ flex: '1 1 90px' }} />
          <TextField label="Weight" placeholder="45 lb" containerStyle={{ flex: '1 1 110px' }} />
          <TextField
            label="Distance"
            labelNote="(miles)"
            inputMode="decimal"
            placeholder="24.5"
            hint="Planned 30 mi"
            containerStyle={{ flex: '1 1 130px' }}
          />
        </div>
      </Card>

      <h2 id="suffix" style={h2}>Suffix</h2>
      <p style={note}>
        <code>suffix</code> puts a unit after the input inside the box. Use <code>Label</code> on its own as the heading
        for a group of fields.
      </p>
      <Card>
        <Label>Duration</Label>
        <div style={{ display: 'flex', gap: 8 }}>
          <TextField suffix="hr" inputMode="numeric" placeholder="1" containerStyle={{ flex: 1 }} />
          <TextField suffix="min" inputMode="numeric" placeholder="20" containerStyle={{ flex: 1 }} />
        </div>
      </Card>

      <h2 id="error-and-disabled" style={h2}>Error and disabled</h2>
      <Card>
        <div style={row}>
          <TextField
            label="Exercise name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={name.trim() ? undefined : 'Give the exercise a name.'}
            containerStyle={{ flex: '1 1 220px' }}
          />
          <TextField label="Locked" value="Read only" disabled onChange={() => undefined} containerStyle={{ flex: '1 1 220px' }} />
        </div>
      </Card>

      <h2 id="title" style={h2}>Title</h2>
      <p style={note}>
        <code>variant=&quot;title&quot;</code> is an editable heading with a dashed underline.
      </p>
      <TextField variant="title" aria-label="Workout name" value={title} onChange={(e) => setTitle(e.target.value)} />

      <h2 id="bare" style={h2}>Bare</h2>
      <p style={note}>
        <code>variant=&quot;bare&quot;</code> is just the input, for a container you style yourself, such as a search
        box. <code>size=&quot;sm&quot;</code> is the compact date-style text.
      </p>
      <Card pad="none" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderRadius: 'var(--radius-md)' }}>
        <Search color="var(--color-muted)" size={17} />
        <TextField variant="bare" aria-label="Search" placeholder="Search exercises" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Card>

      <h2 id="text-area" style={h2}>Text area</h2>
      <p style={note}>A white raised surface for notes.</p>
      <TextArea rows={4} placeholder="Energy, soreness, what worked…" value={notes} onChange={(e) => setNotes(e.target.value)} />

      <h2 id="search-bar" style={h2}>Search bar</h2>
      <p style={note}>
        <code>SearchBar</code>: the magnifier, the query, and Clear once there&apos;s something to clear. On the page it
        sits raised; with <code>inset</code>, inside a card, it sinks in like the other fields. Pass a{' '}
        <code>status</code> (&ldquo;4 exercises&rdquo;) to be read out as the results change.
      </p>
      <SearchBar value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder="Search exercises" status={search ? '3 exercises' : undefined} />
    </DocPage>
  );
}
