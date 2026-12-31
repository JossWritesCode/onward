import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@apollo/client';
import { EMPTY_PASTE } from '../../components/resume/PasteReply';
import { CheckResumePasteMutation } from '../../graphql/operations';
import { keptContactMessage, missingSections, missingSectionsMessage } from './replace';
import { toResumeContent, type ResumeContent } from './types';

/** What the save bar says about pasted JSON, until you save or edit the content. */
type Notice =
  | { kind: 'loaded'; /** What Undo puts back. */ before: ResumeContent; kept: string | null; missing: string | null }
  | { kind: 'undone' };

export type ResumePaste = ReturnType<typeof useResumePaste>;

/**
 * "Replace with JSON" in the resume editor: checks a paste on the server, puts
 * it in the editor unsaved, and can undo that. It also moves the keyboard along
 * when the button you pressed goes away.
 */
export function useResumePaste(resumeId: string, content: ResumeContent, setContent: (content: ResumeContent) => void) {
  const [checkPaste, { loading: checking }] = useMutation(CheckResumePasteMutation);
  const [open, setOpen] = useState(false);
  // Kept here, not in the box, since the box goes away on the Preview tab on phones.
  const [draft, setDraft] = useState(EMPTY_PASTE);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Goes up when the paste box closes, so an answer that arrives after Cancel is ignored.
  const attempt = useRef(0);
  const openButton = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const noticeText = useRef<HTMLDivElement>(null);
  // You can keep typing while a paste is checked. Undo should bring that typing back too.
  const latest = useRef({ content, notice });
  useEffect(() => {
    latest.current = { content, notice };
  });

  // The button you just pressed is gone, so move the keyboard to what comes next.
  useEffect(() => {
    if (notice?.kind === 'loaded') undoButton.current?.focus();
    if (notice?.kind === 'undone') noticeText.current?.focus();
  }, [notice]);

  /** Puts pasted JSON in the editor, unsaved. Returns the problems, if any. */
  async function load(text: string): Promise<string[]> {
    const thisAttempt = attempt.current;
    const cancelled = () => thisAttempt !== attempt.current;
    let result;
    try {
      result = (await checkPaste({ variables: { id: resumeId, text } })).data?.checkResumePaste;
    } catch (caught) {
      if (cancelled()) return [];
      throw caught;
    }
    if (cancelled()) return [];
    if (!result?.content) return result?.errors.map((error) => error.message) ?? ['Something went wrong. Try again.'];

    const loaded = toResumeContent(result.content);
    // Pasting again without editing in between, say to add a section you missed:
    // Undo and the comparison still go back to your own version, not the first paste.
    const { content: current, notice: earlier } = latest.current;
    const before = earlier?.kind === 'loaded' ? earlier.before : current;
    setContent(loaded);
    setNotice({
      kind: 'loaded',
      before,
      kept: keptContactMessage(result.filledFields),
      missing: missingSectionsMessage(missingSections(before, loaded)),
    });
    setOpen(false);
    setDraft(EMPTY_PASTE);
    return [];
  }

  function close() {
    attempt.current += 1;
    setOpen(false);
    setDraft(EMPTY_PASTE);
    openButton.current?.focus();
  }

  function undo() {
    if (notice?.kind !== 'loaded') return;
    setContent(notice.before);
    setNotice({ kind: 'undone' });
  }

  return {
    open,
    toggle: () => (open ? close() : setOpen(true)),
    close,
    checking,
    draft,
    setDraft,
    load,
    undo,
    notice,
    /** Call after a save or an edit to the content: there's nothing to undo any more. */
    clearNotice: () => setNotice(null),
    openButton,
    undoButton,
    noticeText,
  };
}
