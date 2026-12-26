import { flushSync } from 'react-dom';

type TransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

// Runs a state change inside a view transition where the browser supports it.
export function withViewTransition(update: () => void): void {
  const doc = document as TransitionDocument;
  if (doc.startViewTransition) doc.startViewTransition(() => flushSync(update));
  else update();
}
