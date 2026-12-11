'use client';

import { Button } from '../../src/buttons';
import { Card } from '../../src/card';
import { DeleteSection, FormActions } from '../../src/form-actions';
import { TextField } from '../../src/text-field';
import { DocPage, h2, note } from '../docs';

export default function FormActionsPage() {
  return (
    <DocPage title="Form actions">
      <p style={{ ...note, marginTop: 8 }}>
        The buttons at the end of a form, and the way to delete what a page is about. Import <code>FormActions</code>{' '}
        and <code>DeleteSection</code> from <code>@moonshot/design-system/form-actions</code>.
      </p>

      <h2 id="form-actions" style={h2}>Form actions</h2>
      <p style={note}>
        Below a divider, to the right, wrapping on a narrow screen. Put the main action last. <code>compact</code> tightens
        the spacing for a form inside a card.
      </p>
      <Card>
        <TextField label="Name" defaultValue="Upper Push" />
        <FormActions compact>
          <Button tone="neutral" variant="ghost">Cancel</Button>
          <Button>Save workout</Button>
        </FormActions>
      </Card>

      <h2 id="delete-section" style={h2}>Delete section</h2>
      <p style={note}>
        Deleting the thing a page is about (an exercise, a saved workout, a Chronicle entry): a quiet danger button, apart
        from the rest below a divider. The page&apos;s handler asks first where it needs to.
      </p>
      <DeleteSection label="Delete workout" onClick={() => {}} />
    </DocPage>
  );
}
