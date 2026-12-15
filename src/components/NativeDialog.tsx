import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: string;
  subtitle?: string;
  size?: 'narrow' | 'medium' | 'wide' | 'drawer';
  children: ReactNode;
}

/**
 * Accessible native <dialog> wrapper following Modern Web Guidance:
 * - Uses native showModal() (top layer, built-in inert & Esc handling; no redundant role/aria-modal)
 * - Supports closedby="any" + Safari pointerdown/pointerup outside-rect light-dismiss fallback
 * - Resets dialog.returnValue on close
 * - Always exposes a visible Close <button>
 */
export function NativeDialog({
  open,
  onClose,
  titleId,
  title,
  subtitle,
  size = 'medium',
  children,
}: NativeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };
    dialog.addEventListener('close', handleClose);

    // Fallback for browsers without native `closedby="any"` (e.g. Safari)
    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupFallback?.();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`jar-dialog jar-dialog--${size}`}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="jar-dialog__head">
        <div>
          <h1 id={titleId} className="jar-dialog__title">
            {title}
          </h1>
          {subtitle && <p className="jar-dialog__subtitle">{subtitle}</p>}
        </div>
        <button
          type="button"
          className="btn btn--quiet btn--icon"
          aria-label="Close dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <div className="jar-dialog__body">{children}</div>
    </dialog>
  );
}
