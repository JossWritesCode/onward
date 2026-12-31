import { Textarea } from './ui';

/** The text to select and copy yourself, for when the browser doesn't allow a copy button to. */
export default function CopyByHand({ text, noun, label }: { text: string; /** Like "message". */ noun: string; label: string }) {
  return (
    <div>
      <p className="text-sm text-stone-500 dark:text-stone-400" role="status">
        Your browser didn't allow copying. Select the {noun} and copy it yourself:
      </p>
      <Textarea
        readOnly
        rows={8}
        value={text}
        aria-label={label}
        className="mt-1 font-mono text-xs"
        onFocus={(e) => e.currentTarget.select()}
      />
    </div>
  );
}
