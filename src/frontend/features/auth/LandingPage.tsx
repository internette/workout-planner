'use client';

import { useRef, useState } from 'react';
import { Lockup } from '@moonshot/design-system/brand';
import { Button } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { Book, Calendar, Check, ChevronRight, Gem, SparkleTrail } from '@moonshot/design-system/icons';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { Text } from '@moonshot/design-system/typography';
import { RANKS, RANK_XP } from '@/frontend/shared/constants';
import { PROVIDER_NAME, PROVIDERS, type Provider } from '@/shared/auth';
import { Callout } from '@moonshot/design-system/callout';
import { useWindowEvent } from '@moonshot/design-system/utils';
import { ProviderButton } from './ProviderButton';
import styles from './landing.module.css';
import { RankGem } from '@/frontend/components/RankGem';

// ---- the auth card: two modes that differ only in wording, since both are the same OAuth call
function AuthCard({ cardRef, configured, returned, deleted, returnTo }: { cardRef: React.RefObject<HTMLDivElement>; configured: boolean; returned?: string; deleted?: boolean; returnTo?: string }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState<Provider | null>(null);
  // Back from the provider's page (cancelled with Back) can restore this page as it was left, mid sign-in. The buttons
  // work again.
  useWindowEvent('pageshow', (e) => {
    if (e.persisted) setBusy(null);
  });
  // What the server reported when Auth0 sent the person back (see backend/auth0/client.ts), until they try again.
  const [error, setError] = useState<string | null>(
    returned === 'cancelled' ? 'Sign-in was cancelled. Try again when you are ready.' : returned ? 'Sign-in did not finish. Try again.' : null,
  );
  const signingUp = mode === 'signup';

  // The button is a link to the server's login route. Here we only add the pending state, or say plainly that
  // sign-in is not set up.
  const go = (provider: Provider) => (e: React.MouseEvent) => {
    if (!configured) {
      e.preventDefault();
      setError('Sign-in is not set up yet.');
      return;
    }
    setError(null);
    setBusy(provider);
  };

  return (
    <div ref={cardRef}>
      <Card pad="lg" elevation="overlay" className={styles.authCard} style={{ borderRadius: 'var(--radius-xl)' }}>
        <Text variant="micro" tone="accent" as="div">
          {signingUp ? 'First transformation' : 'Welcome back'}
        </Text>
        <Text variant="heading" as="h2" className={styles.authTitle} style={{ margin: 'var(--space-2) 0 0' }}>
          {signingUp ? 'Begin your ritual' : 'Step back through'}
        </Text>
        <Text variant="body" tone="muted" as="p" className={styles.authNote} style={{ margin: 'var(--space-2) 0 0' }}>
          {signingUp ? 'Two taps, and your first quest is one planned session away.' : 'Your plan and your Chronicle are right where you left them.'}
        </Text>

        {PROVIDERS.length ? (
          <div className={styles.providers}>
            {PROVIDERS.map((p) => (
              <ProviderButton key={p} provider={p} onClick={go(p)} busy={busy === p} disabled={!!busy} returnTo={returnTo}>
                {busy === p ? `Opening ${PROVIDER_NAME[p]}…` : `Continue with ${PROVIDER_NAME[p]}`}
              </ProviderButton>
            ))}
          </div>
        ) : (
          // Every provider is switched off in vendors.config.ts, so there is no way in to offer.
          <Callout tone="danger" style={{ marginTop: 'var(--space-3)' }}>
            Sign-in is closed for now. Check back soon.
          </Callout>
        )}

        {error ? (
          <Callout tone="danger" role="alert" style={{ marginTop: 'var(--space-3)' }}>
            {error}
          </Callout>
        ) : null}
        {deleted ? (
          <p className={styles.notice} role="status">
            Your account and information were permanently deleted.
          </p>
        ) : null}

        <Text variant="small" tone="muted" as="p" className={styles.legal}>
          No password to lose. {signingUp ? 'Continuing accepts the terms and the privacy policy.' : 'We only ever read your name and email.'}
        </Text>

        <div className={styles.toggle}>
          <Text variant="body" tone="muted" as="span" style={{ lineHeight: 'inherit' }}>
            {signingUp ? 'Already sworn in?' : 'First time here?'}
          </Text>
          <Button tone="primary" variant="link" size="sm" className={styles.toggleLink} onClick={() => setMode(signingUp ? 'signin' : 'signup')}>
            {signingUp ? 'Step back through' : 'Begin your ritual'}
          </Button>
        </div>
      </Card>
    </div>
  );
}

const STEPS = [
  { icon: Calendar, title: 'Set the week', body: 'Plan lifts and rides against the calendar. Anything that works, repeat it weekly and stop deciding.' },
  { icon: Check, title: 'Clear the day', body: 'Tick each exercise as you finish it. The bar fills, the streak holds, the quest resolves in its own words.' },
  { icon: Book, title: 'Seal the chronicle', body: 'Write down how it felt while it is still warm — a mood, an effort, a sentence. Read any of it back later.' },
];

// The first three rungs of the real ladder, with their real thresholds.
const LADDER = RANKS.slice(0, 3).map((r, i) => ({
  name: r.name,
  gem: r.gem,
  need: i === 0 ? 'Start' : RANK_XP[i - 1].toLocaleString('en-US') + ' XP',
}));

const Section = ({ children, last }: { children: React.ReactNode; last?: boolean }) => (
  <section className={`${styles.band} ${styles.sectionGap}`} style={last ? { paddingBottom: 'calc(2 * var(--space-7))' } : undefined}>
    <div className={styles.inner}>{children}</div>
  </section>
);

/** Explains what Moonshot is, and lets a returning person in within one screen height. */
export function LandingPage({ configured, returned, deleted, returnTo }: { configured: boolean; returned?: string; deleted?: boolean; returnTo?: string }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const focusCard = () => cardRef.current?.querySelector<HTMLElement>('a')?.focus();
  // No provider is chosen yet, so the closing button takes the person back to the card rather than signing in.
  const toCard = () => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    focusCard();
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerRow}>
          <Lockup height={28} />
        </div>
      </header>

      <main>
        <section className={`${styles.band} ${styles.hero}`}>
          <div className={styles.inner}>
            <div className={styles.heroText}>
              <span className={styles.eyebrowRow}>
                <Text variant="micro" tone="accent">
                  The work is the transformation
                </Text>
                <SparkleTrail className={styles.trail} />
              </span>
              <Text variant="hero" as="h1" style={{ margin: 'var(--space-4) 0 0', textWrap: 'balance' }}>
                Answer the call.
                <br />
                Then do the sets.
              </Text>
              <Text variant="body" tone="muted" as="p" className={styles.subhead} style={{ fontSize: 'var(--text-lg)' }}>
                Moonshot gives every training day a quest, every finished session its transformation, and every honest reflection somewhere to live.
              </Text>
            </div>
            <div className={styles.authWrap}>
              <AuthCard cardRef={cardRef} configured={configured} returned={returned} deleted={deleted} returnTo={returnTo} />
            </div>
          </div>
        </section>

        <Section>
          <Text variant="micro" tone="slate" as="h2" style={{ margin: 0 }}>
            How a day goes
          </Text>
          <div className={styles.steps}>
            {STEPS.map(({ icon: Icon, title, body }) => (
              <Card key={title} pad="lg" className={styles.step} style={{ padding: 'var(--space-6)' }}>
                <span className={styles.stepIcon}>
                  <Icon size={21} color="var(--color-accent)" />
                </span>
                <Text variant="subheading" as="h3" className={styles.stepTitle}>
                  {title}
                </Text>
                <Text variant="body" tone="muted" as="p" className={styles.stepBody}>
                  {body}
                </Text>
              </Card>
            ))}
          </div>
        </Section>

        <Section>
          <div className={styles.quest}>
            <div className={styles.col}>
              <Text variant="micro" tone="accent" as="div">
                A quest a day
              </Text>
              <Text variant="headline" as="h2" className={styles.headline}>
                Not a badge bolted on afterwards
              </Text>
              {/* The deeper slate: on the gradient's periwinkle middle, plain slate falls just under 4.5:1. */}
              <Text variant="body" as="p" tone="slate" className={styles.questBody}>
                Every day with a session on your plan gets a quest, and it resolves in its own words once that day is clear. On a rest day it says so and leaves you alone.
              </Text>
            </div>
            <Card pad="md" className={styles.col} style={{ padding: 'var(--space-5)' }}>
              <div className={styles.cleared}>
                <Gem size={22} />
                <div style={{ minWidth: 0 }}>
                  <Text variant="micro" tone="accent" as="div">
                    Quest cleared
                  </Text>
                  <Text variant="subheading" as="div" style={{ marginTop: 'var(--space-1)' }}>
                    Break the illusion
                  </Text>
                  <Text variant="body" tone="muted" as="div" style={{ marginTop: 'var(--space-1)' }}>
                    The illusion broke. It was never impossible.
                  </Text>
                </div>
              </div>
              <ProgressBar value={100} style={{ marginTop: 'var(--space-5)' }} />
              <div className={styles.progressRow}>
                <Text variant="body" tone="accent" weight="semibold">
                  5 of 5 done
                </Text>
                <Text variant="body" tone="muted">
                  Upper Body Push
                </Text>
              </div>
            </Card>
          </div>
        </Section>

        <Section>
          <div className={styles.ranks}>
            <div className={styles.ranksLeft}>
              <Text variant="micro" tone="slate" as="div">
                {RANKS.length === 20 ? 'Twenty ranks' : `${RANKS.length} ranks`}
              </Text>
              <Text variant="headline" as="h2" className={styles.headline}>
                Earned in experience, not in weeks
              </Text>
              <Text variant="body" tone="muted" as="p" className={styles.ranksBody}>
                Every exercise you clear is worth something, every finished session more. Rank names carry it from {RANKS[0].name} to {RANKS[RANKS.length - 1].name}.
              </Text>
            </div>
            <div className={styles.ranksRight}>
              {LADDER.map((r) => (
                <div key={r.name} className={styles.rank}>
                  <RankGem fill={r.gem} />
                  <Text variant="strong" className={styles.rankName}>
                    {r.name}
                  </Text>
                  <Text variant="figure" tone="muted">
                    {r.need}
                  </Text>
                </div>
              ))}
              <Text variant="body" tone="muted" className={styles.more}>
                …and {RANKS.length - LADDER.length} more above these.
              </Text>
            </div>
          </div>
        </Section>

        <Section last>
          <Card pad="lg" className={styles.closing} style={{ borderRadius: 'var(--radius-xl)', padding: 'calc(2 * var(--space-5)) var(--space-6)' }}>
            <Text variant="headline" as="h2" style={{ margin: 0, textWrap: 'balance' }}>
              The city is quiet. That never lasts.
            </Text>
            <Text variant="body" tone="muted" as="p" className={styles.closingBody}>
              Sign in, plan a session, and that day has a quest on it.
            </Text>
            <div className={styles.closingCta}>
              <Button tone="primary" size="lg" glow onClick={toCard}>
                Step through
                <ChevronRight color="var(--color-surface)" strokeWidth={2.4} size={17} />
              </Button>
            </div>
          </Card>
        </Section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerRow}>
          <Lockup height={24} />
          <Text variant="body" tone="muted">
            A training plan with a transformation sequence.
          </Text>
        </div>
      </footer>
    </div>
  );
}
