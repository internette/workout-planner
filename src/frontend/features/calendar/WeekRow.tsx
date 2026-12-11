import { IconTile } from '@moonshot/design-system/icon-tile';
import { Card } from '@moonshot/design-system/card';
import { Text } from '@moonshot/design-system/typography';
import { Button } from '@moonshot/design-system/buttons';
import { Plus } from '@moonshot/design-system/icons';
import { StatusDot } from '@moonshot/design-system/status-dot';
import { SessionTags } from '@/frontend/components/SessionTags';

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
        <Text variant="micro" as="h2" tone={row?.labelTone} style={{ margin: 'var(--space-4) 0 var(--space-2)' }}>
          {row?.label}
        </Text>
      ) : null}
      {row?.hasRow ? (
        <Card
          as="button"
          pad="sm"
          interactive
          onClick={row?.open}
          aria-label={row?.aria}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
          }}
        >
          <IconTile as="span" size="xs" variant="flat" aria-hidden>{row?.icoSvg}</IconTile>
          <div style={{ minWidth: '0', flex: '1' }}>
            <SessionTags program={row?.program} type={row?.typeLabel} />
            <Text variant="subheading" as="div">
              {row?.name}
            </Text>
            <Text
              variant="body"
              as="div"
              tone="muted"
              style={{ marginTop: 'var(--space-1)' }}
            >
              {row?.meta}
            </Text>
          </div>
          <span style={{ marginLeft: 'auto' }}>
            <StatusDot status={row?.dot} size="md" />
          </span>
        </Card>
      ) : null}
    </div>
  );
}
