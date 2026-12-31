import type { ResumePaste } from '../../lib/resume/useResumePaste';
import { Button } from '../ui';

/**
 * What happened to the JSON you loaded, with Undo. Keep it on the page even
 * with nothing to say, since screen readers only announce changes to a status
 * box they already know about.
 */
export default function PasteNotice({ paste: { notice, undo, undoButton, noticeText } }: { paste: ResumePaste }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div ref={noticeText} tabIndex={-1} role="status" className="min-w-0 flex-1 text-sm font-semibold outline-none">
        {notice?.kind === 'loaded' && (
          <>
            <p>New version loaded. Look it over, then save it.</p>
            {notice.missing && <p className="text-amber-800 dark:text-amber-200">{notice.missing}</p>}
            {notice.kept && <p className="text-stone-500 dark:text-stone-400">{notice.kept}</p>}
          </>
        )}
        {notice?.kind === 'undone' && <p>Your earlier version is back.</p>}
      </div>
      {notice?.kind === 'loaded' && (
        <Button ref={undoButton} variant="secondary" onClick={undo}>
          Undo
        </Button>
      )}
    </div>
  );
}
