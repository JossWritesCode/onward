import { useState, type Dispatch, type SetStateAction } from 'react';
import type { ResumeContent } from '../../lib/resume/types';
import { useCopy } from '../../lib/useCopy';
import CopyByHand from '../CopyByHand';
import { CheckIcon, CopyIcon } from '../icons';
import { Button } from '../ui';
import PasteReply, { type PasteDraft } from './PasteReply';

/** The open "Replace with JSON" box in the resume editor. Loading fills the editor and saves nothing. */
export default function ReplaceWithJson({
  content,
  draft,
  setDraft,
  unsavedEdits,
  busy,
  saving,
  onLoad,
  onCancel,
}: {
  /** What's in the editor now, saved or not. */
  content: ResumeContent;
  /** What's in the paste box. */
  draft: PasteDraft;
  setDraft: Dispatch<SetStateAction<PasteDraft>>;
  unsavedEdits: boolean;
  busy: boolean;
  saving: boolean;
  /** Returns the problems with the paste, if any. */
  onLoad: (text: string) => Promise<string[]>;
  onCancel: () => void;
}) {
  const { copied, copy } = useCopy();
  const [byHand, setByHand] = useState<string | null>(null);

  async function copyCurrent() {
    setByHand(null);
    const json = JSON.stringify(content, null, 2);
    if (!(await copy(json))) setByHand(json);
  }

  return (
    <div id="replace-json-panel" className="space-y-4">
      <div id="replace-json-note" className="space-y-2 text-stone-600 dark:text-stone-300">
        <p>
          This replaces everything in your resume, so paste the whole thing. Anything you leave out will be removed,
          except your contact details. Nothing is saved until you click Save changes.
        </p>
        {unsavedEdits && <p className="font-bold">You have unsaved edits. They'll be replaced too.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={copyCurrent}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? 'Copied' : 'Copy current JSON'}
        </Button>
        <span className="sr-only" aria-live="polite">
          {copied ? 'Copied your current JSON.' : ''}
        </span>
      </div>
      {byHand && <CopyByHand text={byHand} noun="JSON" label="Current JSON" />}
      <PasteReply
        id="replace-json"
        draft={draft}
        setDraft={setDraft}
        label="New resume JSON"
        hint="Code-fence marks, stray commas, and curly quotes are fine."
        describedBy="replace-json-note"
        submitLabel="Load into editor"
        busyLabel="Loading…"
        busy={busy}
        disabled={saving}
        // Not when you come back from the Preview tab with something already pasted.
        autoFocus={draft.text === ''}
        onSubmit={onLoad}
        onCancel={onCancel}
      />
    </div>
  );
}
