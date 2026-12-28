'use client';

import { Dialog } from '@base-ui/react/dialog';
import { cn } from '@/lib/utils';

/**
 * Behaviour-only modal wrapper.
 *
 * Base UI handles focus trapping and Escape. Callers supply the layout
 * classes and style the dialog surface.
 */

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Classes for the full-screen flex container holding the dialog surface.
   * Mirrors the single overlay `div` these call sites used, so their existing
   * alignment (`items-end … sm:items-center`, etc.) carries over verbatim.
   */
  className?: string;
  /** Accessible name, when no visible title element provides one. */
  ariaLabel?: string;
  /** Id of the element naming the dialog. Use instead of `ariaLabel`. */
  ariaLabelledBy?: string;
  /** Id of the element describing the dialog. */
  ariaDescribedBy?: string;
  children: React.ReactNode;
  'data-testid'?: string;
}

export function Modal({
  open,
  onOpenChange,
  className,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  children,
  'data-testid': testId,
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-65 bg-black/70 backdrop-blur-xs transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          data-testid={testId}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          className={cn('fixed inset-0 z-65 flex justify-center p-4', className)}
        >
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
