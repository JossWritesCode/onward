import { useEffect, useRef, useState } from 'react';

const SHOWN_FOR = 2500;

/**
 * For a copy button that says "Copied" for a moment. `copy` answers false when
 * the browser doesn't allow it, so you can offer another way.
 */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return false;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), SHOWN_FOR);
    return true;
  }

  return { copied, copy };
}
