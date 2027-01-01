import { IconButton, Pressable } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { vars } from '@moonshot/design-system/colors';
import { ChevronRight, GemPip, Info, Sparkle } from '@moonshot/design-system/icons';
import { Popover } from '@moonshot/design-system/popover';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { Text } from '@moonshot/design-system/typography';
import { t } from '@/frontend/features/planner/viewHelpers';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { BossGlyph } from '@/frontend/features/boss/BossGlyph';
import { useWornCrest } from '@/frontend/features/boss/loot';
import { RANKS } from '@/frontend/shared/constants';
import { rankLine } from '@moonshot/core/profile/profileRows';

/** Profile: the avatar and name, the rank and the XP to the next one, and where the next boss is. */
export function ProfileHeaderCard({ v }: { v: PlannerVals }) {
  const n = v.bossNext;
  const line = rankLine(v.rankProgress, n ? { fighting: n.label === 'Fighting now', name: n.value, away: n.aside } : null);
  // Boss loot: a beaten boss's crest, when one is worn, takes the badge's place. The rank pill below keeps the gem.
  const crestK = useWornCrest(v.bossWonKs);
  const crest = crestK == null ? null : v.bossCrests?.find((c) => c.k === crestK);
  return (
    <Card
      pad="lg"
      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-4)' }}
    >
      {/* The gem ring: the brand gradient, a white gap, then the photo (or the initial). The badge
          carries the gem of the current rank. */}
      <div
        style={{
          position: 'relative',
          width: '86px',
          height: '86px',
          flex: 'none',
          borderRadius: 'var(--radius-full)',
          background: 'var(--gradient-gem)',
        }}
      >
        <span
          style={{
            position: 'absolute',
            inset: '3px',
            borderRadius: 'var(--radius-full)',
            background: 'var(--color-surface)',
          }}
        ></span>
        <div
          style={{
            position: 'absolute',
            inset: '6px',
            borderRadius: 'var(--radius-full)',
            // A wash of the ink color over the gradient keeps the initial readable (3:1) on its palest part: a
            // little darker in light mode, where the initial is white, a little lighter in dark, where it's dark.
            background:
              'linear-gradient(color-mix(in srgb, var(--color-ink) var(--alpha-2), transparent), color-mix(in srgb, var(--color-ink) var(--alpha-2), transparent)), var(--gradient-gem)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="display" tone="inverse">
            {v.profileInitial}
          </Text>
          {v.profilePicture ? (
            // Covers the initial. If the photo will not load it hides itself and the initial shows.
            // No referrer, because Google's image host refuses some. A plain <img>, since next/image would
            // need this address listed in the config and cannot hide itself on error.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={v.profilePicture}
              alt=""
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              style={{
                position: 'absolute',
                inset: '0',
                width: '100%',
                height: '100%',
                borderRadius: 'var(--radius-full)',
                objectFit: 'cover',
              }}
            />
          ) : null}
        </div>
        <span style={{ position: 'absolute', top: '0', right: '-3px' }}>
          <Sparkle size={16} color={vars.gold} glow={5} />
        </span>
        {crest ? (
          <span
            role="img"
            aria-label={'Wearing ' + crest.name.replace(/^The /, 'the ') + '’s crest'}
            title={crest.name.replace(/^The /, '') + ' crest'}
            style={{
              position: 'absolute',
              right: '-6px',
              bottom: '-6px',
              width: '34px',
              height: '34px',
              borderRadius: 'var(--radius-full)',
              background: crest.tint,
              boxShadow: '0 0 0 2px var(--color-surface), var(--elevation-raised)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BossGlyph k={crest.k} fill={crest.deep} size={24} solid />
          </span>
        ) : (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: '-3px',
              bottom: '-3px',
              width: '28px',
              height: '28px',
              borderRadius: 'var(--radius-full)',
              background: 'var(--color-surface)',
              boxShadow: 'var(--elevation-raised)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GemPip fill={v.avatarGem} />
          </span>
        )}
      </div>
      <div style={{ minWidth: '0', flex: '1 1 200px' }}>
        <Text variant="title" as="h2" style={{ margin: '0' }}>
          {v.profileName}
        </Text>
        {v.profileSince ? (
          <Text variant="body" as="p" tone="muted" style={{ margin: 'var(--space-1) 0 0' }}>
            {v.profileSince}
          </Text>
        ) : null}
        <Pressable
          onClick={v.openRanks}
          title={'See all ' + RANKS.length + ' ranks'}
          aria-label={v.rankName + ' — see all ' + RANKS.length + ' ranks'}
          aria-haspopup="dialog"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            marginTop: 'var(--space-2)',
            minHeight: '36px',
            padding: 'var(--space-2) var(--space-4) var(--space-2) var(--space-3)',
            borderRadius: 'var(--radius-full)',
            fontSize: 'var(--text-base)',
            fontWeight: 'var(--font-weight-bold)',
            ...v.rankPill,
          }}
          hit
        >
          <GemPip fill={v.rankGemColor} />
          {t(v.rankName)}
          <ChevronRight strokeWidth={2.4} size={12} style={{ opacity: 'var(--alpha-6)' }} />
        </Pressable>
        <Popover
          open={!!v.xpInfoOpen}
          onClose={v.closeXp}
          width={280}
          top={34}
          pad="sm"
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}
          content={
            <>
              <Text variant="micro" tone="slate" style={{ display: 'block' }}>
                How progress works
              </Text>
              <Text
                variant="body"
                tone="ink"
                style={{ display: 'block', marginTop: 'var(--space-2)', textWrap: 'pretty' }}
              >
                Each exercise you complete earns 10 XP, and finishing a whole workout earns 50
                XP on top. Ranks unlock at fixed XP totals.
              </Text>
              <Text variant="figure" tone="accent" style={{ display: 'block', marginTop: 'var(--space-3)' }}>
                {v.xpLine}
              </Text>
            </>
          }
        >
          <ProgressBar value={v.rankBarPct ?? 0} track="mist" style={{ flex: '1 1 180px', maxWidth: '260px' }} />
          <span
            style={{
              fontSize: 'var(--text-sm)',
              fontWeight: 'var(--font-weight-semibold)',
              color: 'var(--color-slate)',
            }}
          >
            {line}
          </span>
          <IconButton
            label="How XP works"
            size="md"
            circle
            aria-expanded={!!v.xpInfoOpen}
            onClick={v.toggleXpInfo}
            title="How XP works"
            style={{ margin: 'calc(-1 * var(--space-1))' }}
          >
            <Info color="var(--color-muted)" size={16} />
          </IconButton>
        </Popover>
      </div>
    </Card>
  );
}
