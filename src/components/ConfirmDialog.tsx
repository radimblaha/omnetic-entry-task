import {AlertDialog} from 'radix-ui';
import {Button} from './Button';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  /** Called on the cancel button or Escape; an alert dialog ignores a click outside. */
  onCancel: () => void;
};

/**
 * Asks to confirm a destructive action: deleting a todo (ADR-024) or discarding unsaved changes
 * (ADR-026). The Radix alert dialog traps focus and closes on Escape:
 * https://www.radix-ui.com/primitives/docs/components/alert-dialog
 *
 * The prototype has no dialog; it is a `.card` over the page, with the prototype's heading,
 * intro text and `.actions` row. The parent controls `open`: it closes the dialog in
 * `onConfirm` and `onCancel`.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onCancel();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-10 bg-fill-darkBlue/40" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-10 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-card bg-fill-white p-6 shadow-menu max-[480px]:p-4">
          <AlertDialog.Title className="text-heading-3 font-heading-1">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 mb-6 text-small text-text-secondary">
            {description}
          </AlertDialog.Description>
          <div className="flex justify-between gap-3 max-[480px]:flex-col-reverse max-[480px]:*:w-full">
            <AlertDialog.Cancel asChild>
              <Button variant="ghost">{cancelLabel}</Button>
            </AlertDialog.Cancel>
            <Button variant="danger" onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
