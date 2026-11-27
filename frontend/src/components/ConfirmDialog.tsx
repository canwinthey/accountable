import * as AlertDialog from "@radix-ui/react-alert-dialog";
import type { DeleteDialog } from "../lib/deletion";

interface ConfirmDialogProps {
  dialog: DeleteDialog;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** Centred dialog. Blocked dialogs only offer Close. Escape closes it. */
export function ConfirmDialog({ dialog, busy, error, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" style={{ zIndex: 50 }} />
        <AlertDialog.Content className="dialog">
          <AlertDialog.Title asChild>
            <h2>{dialog.title}</h2>
          </AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div>
              {dialog.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {dialog.items.length > 0 ? (
                <ul>
                  {dialog.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </AlertDialog.Description>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <button className="btn" type="button">
                {dialog.blocked ? "Close" : "Cancel"}
              </button>
            </AlertDialog.Cancel>
            {dialog.blocked ? null : (
              <button className="btn danger" type="button" onClick={onConfirm} disabled={busy}>
                {busy ? "Deleting" : dialog.confirmLabel}
              </button>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
