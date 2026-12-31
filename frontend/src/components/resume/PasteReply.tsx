import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { SparklesIcon } from '../icons';
import { Button, ErrorBanner, Field, Textarea } from '../ui';

/** What's in a paste box, and what was wrong with it. */
export type PasteDraft = { text: string; errors: string[] };
export const EMPTY_PASTE: PasteDraft = { text: '', errors: [] };

/**
 * A box to paste resume JSON into, with a button that hands it over.
 * `onSubmit` returns the problems, if any. The parent keeps the draft, so it
 * can outlive the box, like when the editor switches tabs on a phone.
 *
 * It isn't a <form>, because the resume editor around it already is one, and
 * a form can't sit inside another. Its button never submits the outer form.
 */
export default function PasteReply({
  id,
  draft,
  setDraft,
  label = "ChatGPT's reply",
  hint = 'Paste the whole reply. Code-fence marks, stray commas, and curly quotes are fine.',
  submitLabel,
  busyLabel,
  busy,
  disabled = false,
  autoFocus = false,
  describedBy,
  onSubmit,
  onCancel,
}: {
  id: string;
  draft: PasteDraft;
  setDraft: Dispatch<SetStateAction<PasteDraft>>;
  label?: string;
  hint?: ReactNode;
  submitLabel: string;
  busyLabel: string;
  busy: boolean;
  /** Turns the button off for a reason outside this box, like a save under way. */
  disabled?: boolean;
  autoFocus?: boolean;
  /** The id of a note that screen readers should read with the box. */
  describedBy?: string;
  onSubmit: (text: string) => Promise<string[]>;
  onCancel?: () => void;
}) {
  const { text, errors } = draft;
  const setErrors = (errors: string[]) => setDraft((current) => ({ ...current, errors }));

  async function submit() {
    setErrors([]);
    try {
      setErrors(await onSubmit(text));
    } catch (caught) {
      setErrors([caught instanceof Error ? caught.message : 'Something went wrong. Try again.']);
    }
  }

  return (
    <div className="space-y-3">
      <Field label={label} htmlFor={id} hint={hint}>
        <Textarea
          id={id}
          value={text}
          onChange={(event) => {
            const text = event.target.value;
            setDraft((current) => ({ ...current, text }));
          }}
          rows={8}
          spellCheck={false}
          autoFocus={autoFocus}
          aria-describedby={describedBy}
          placeholder={'```json\n{\n  "name": "...",\n  ...\n}\n```'}
          className="font-mono text-sm"
        />
      </Field>
      <ErrorBanner messages={errors} />
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={submit} disabled={busy || disabled || text.trim() === ''}>
          <SparklesIcon /> {busy ? busyLabel : submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
