'use client';

import { Button } from '../../src/buttons';
import { Card } from '../../src/card';
import { DumbbellSmall, Pencil, Plus } from '../../src/icons';
import { BackBar, PageHeader } from '../../src/page-header';
import { DocPage, h2, note } from '../docs';

const frame = { maxWidth: 420 };

export default function PageHeaderPage() {
  return (
    <DocPage title="Page header">
      <p style={{ ...note, marginTop: 8 }}>
        The top of every page. Import <code>PageHeader</code> and <code>BackBar</code> from{' '}
        <code>@moonshot/design-system/page-header</code>.
      </p>

      <h2 id="section-pages" style={h2}>Section pages</h2>
      <p style={note}>
        <code>level=&quot;section&quot;</code> (the default) is a section&apos;s own page: Progress, the Spellbook, the
        Chronicle. A muted <code>count</code> can sit beside the title, an <code>action</code> at the right of its line, and
        an <code>intro</code> under it.
      </p>
      <Card style={frame}>
        <PageHeader
          title="Chronicle"
          count="24 entries"
          action={
            <Button tone="secondary" size="sm">
              <Plus color="var(--color-accent-deep)" size={16} />
              New entry
            </Button>
          }
          intro="How each session felt, in your own words."
        />
      </Card>

      <h2 id="inner-pages" style={h2}>Inner pages</h2>
      <p style={note}>
        A page reached from another starts with a <code>BackBar</code>: Back, named for where it goes, and the page&apos;s
        own buttons at the right. Under it, <code>level=&quot;inner&quot;</code> always sits 20px below. An{' '}
        <code>eyebrow</code> (a small line above the title) and an <code>icon</code> on its tile are optional, so an
        exercise and a program line up the same.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Card style={frame}>
          <BackBar label="Spellbook" onBack={() => {}}>
            <Button tone="secondary" size="sm">
              <Pencil color="var(--color-accent-deep)" size={16} />
              Edit
            </Button>
          </BackBar>
          <PageHeader level="inner" icon={<DumbbellSmall size={22} color="var(--color-accent)" />} eyebrow="Exercise" title="Dead Hang" />
        </Card>
        <Card style={frame}>
          <BackBar label="Your programs" onBack={() => {}} />
          <PageHeader level="inner" eyebrow="Running · week 2 of 4" title="Beginner Lifting 2" />
        </Card>
        <Card style={frame}>
          <BackBar label="Profile" onBack={() => {}} />
          <PageHeader level="inner" title="Achievements" intro="312 earned. Every workout you’ve done counts." />
        </Card>
      </div>
    </DocPage>
  );
}
