import { IconTile } from '@moonshot/design-system/icon-tile';
import { ListRow } from '@moonshot/design-system/list-row';
import { Text } from '@moonshot/design-system/typography';
import { Button } from '@moonshot/design-system/buttons';
import { Plus, Shield } from '@moonshot/design-system/icons';
import { Chip } from '@moonshot/design-system/chip';
import { Row } from '@moonshot/design-system/layout';

/** A day in the Week view: its session, or a rest day. */
export function WeekRow({ row }: { row: any }) {
  return (
    <div>
      {row?.isRest ? (
        // A rest day is one quiet line, its date and "Rest": the week's sessions get the room.
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', margin: 'var(--space-3) 0 var(--space-1)', minHeight: '44px' }}>
          <Text variant="micro" as="h2" tone={row?.labelTone} style={{ flex: 'none', margin: 0 }}>
            {row?.label}
          </Text>
          <span aria-hidden="true" style={{ flex: '1', height: '1px', background: 'var(--color-line)' }} />
          <Text variant="small" tone="muted" style={{ flex: 'none' }}>
            {row?.days > 1 ? 'Rest days' : 'Rest day'}
          </Text>
          {row?.add ? (
            <Button tone="secondary" variant="ghost" size="sm" onClick={row.add} aria-label={row.addAria} style={{ flex: 'none', marginRight: 'calc(-1 * var(--space-3))' }}>
              <Plus color="var(--color-accent-deep)" size={15} />
              Add
            </Button>
          ) : null}
        </div>
      ) : null}
      {row?.showLabel && !row?.isRest ? (
        <Row gap={2} align="center" justify="between" style={{ margin: 'var(--space-4) 0 var(--space-2)' }}>
          <Text variant="micro" as="h2" tone={row?.labelTone} style={{ margin: 0 }}>
            {row?.label}
          </Text>
          {/* A miss a streak shield covers says so by its date (rule 15a). */}
          {row?.shielded ? (
            <Chip tone="neutral" size="xs" icon={<Shield size={12} />}>
              Shield used
            </Chip>
          ) : null}
        </Row>
      ) : null}
      {row?.hasRow ? (
        // Drawn as every workout row is (spellbook rule 1a); how it went in words on its right (calendar rule 15).
        <ListRow
          align="top"
          leading={<IconTile as="span" size="xs" variant="flat" aria-hidden>{row?.icoSvg}</IconTile>}
          eyebrow={row?.typeLabel}
          title={row?.name}
          meta={row?.meta}
          status={row?.status ? <Chip tone={row?.dot === 'done' ? 'soft' : 'neutral'} size="xs">{row.status}</Chip> : undefined}
          aria-label={row?.aria}
          onClick={row?.open}
        />
      ) : null}
    </div>
  );
}
