'use client';
// A program from Claude or ChatGPT (docs/specs/assistant-plans.md rules 45 to 48): the coach's look-over page, saying
// who sent it, with the look-over's own buttons. Asking for changes goes back to the assistant, not the coach.

import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Dialog } from '@moonshot/design-system/dialog';
import { Close } from '@moonshot/design-system/icons';
import { cleanAnswers, type ProgramDraft } from '@moonshot/core/programDraft';
import { LookOver } from '@/frontend/features/programs/ProgramBuild';

export function AssistantProgram({ id, program, createdAt, from, busy, problem, onClose, onKeep, onAsk, onDiscard }: {
  id: string;
  program: ProgramDraft;
  createdAt: string;
  /** Who sent it: "Claude", "ChatGPT" or "Your assistant". */
  from: string;
  /** The assistant to ask for changes, when one is on. */
  onAsk: (() => void) | null;
  busy: boolean;
  problem: string;
  onClose: () => void;
  onKeep: (start: boolean) => void;
  onDiscard: () => void;
}) {
  const closeButton = (
    <Button tone="neutral" variant="ghost" size="sm" onClick={onClose} aria-label="Close" style={{ marginRight: -10 }}>
      <Close color="var(--color-muted)" size={18} />
    </Button>
  );
  return (
    <Dialog open variant="fullscreen" closeButton={false} labelledBy="build-title" onClose={onClose}>
      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', padding: 'var(--space-5) var(--space-5) var(--space-7)', maxWidth: 'var(--layout-form-max)', margin: '0 auto' }}>
        <div style={{ flex: 1 }}>
          <LookOver w={{ id, answers: cleanAnswers({}), draft: program, createdAt }} training={null} from={from} closeButton={closeButton} />
          {problem ? (
            <Callout tone="warning" role="alert" style={{ marginTop: 'var(--space-5)' }}>
              {problem}
            </Callout>
          ) : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-6)' }}>
          <Button tone="primary" size="lg" fullWidth onClick={() => onKeep(true)} disabled={busy}>
            Start program
          </Button>
          <Button tone="secondary" size="md" fullWidth onClick={() => onKeep(false)} disabled={busy}>
            Save for later
          </Button>
          {onAsk ? (
            <Button tone="secondary" size="md" fullWidth onClick={onAsk} disabled={busy}>
              Ask {from} for changes
            </Button>
          ) : null}
          <Button tone="neutral" variant="ghost" size="md" fullWidth onClick={onDiscard} disabled={busy}>
            Don’t keep it
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
