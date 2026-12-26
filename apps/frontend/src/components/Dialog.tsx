import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props {
  labelledBy: string;
  /** Called on Escape or a click outside. The owner decides whether to close. */
  onRequestClose: () => void;
  className: string;
  children: ReactNode;
}

// The native modal dialog keeps focus inside, makes the page behind it inert
// and returns focus to the control that opened it.
export default function Dialog({ labelledBy, onRequestClose, className, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    // showModal focuses the first control, which is usually the close button.
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = overflow;
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={`sheet m-0 max-h-none max-w-none bg-surface p-0 text-ink ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose();
      }}
      onKeyDown={(event) => {
        // Browsers let a second Escape skip the cancel event, which would close
        // the dialog behind the owner's back and drop unsaved text.
        if (event.key === 'Escape') {
          event.preventDefault();
          onRequestClose();
        }
      }}
      onMouseDown={(event) => {
        pressedOutside.current = event.target === ref.current;
      }}
      onClick={(event) => {
        // Dragging a text selection out of a field must not count as a click outside.
        if (event.target === ref.current && pressedOutside.current) onRequestClose();
      }}
    >
      {children}
    </dialog>
  );
}
