import { useState } from "react";
import { errorMessage } from "../api/client";
import {
  useContact,
  useDeal,
  useDeleteActivity,
  useDeleteContact,
  useDeleteDeal,
  useDeleteOrganization,
  useOrganization,
} from "../api/hooks";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useToast } from "../components/Toast";
import { activityDelete, contactDelete, dealDelete, organizationDelete, type DeleteDialog } from "../lib/deletion";

interface FlowProps {
  dialog: DeleteDialog | null;
  loadError?: string | null;
  remove: () => Promise<unknown>;
  doneMessage: string;
  onClose: () => void;
  onDone: () => void;
}

/** Shared behaviour: confirm, delete, report the result. Waits for the server before closing. */
function DeleteFlow({ dialog, loadError, remove, doneMessage, onClose, onDone }: FlowProps) {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (loadError) {
    return (
      <ConfirmDialog
        dialog={{ blocked: true, title: "Could not load this record", lines: [loadError], items: [], confirmLabel: "Delete" }}
        onConfirm={onClose}
        onClose={onClose}
      />
    );
  }
  if (!dialog) return null;
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await remove();
      notify(doneMessage);
      onDone();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  return <ConfirmDialog dialog={dialog} busy={busy} error={error} onConfirm={confirm} onClose={onClose} />;
}

interface Common {
  id: number;
  onClose: () => void;
  onDone: () => void;
}

export function DeleteOrganization({ id, onClose, onDone }: Common) {
  const query = useOrganization(id);
  const del = useDeleteOrganization();
  return (
    <DeleteFlow
      dialog={query.data ? organizationDelete(query.data) : null}
      loadError={query.isError ? errorMessage(query.error) : null}
      remove={() => del.mutateAsync(id)}
      doneMessage="Organization deleted."
      onClose={onClose}
      onDone={onDone}
    />
  );
}

export function DeleteContact({ id, onClose, onDone }: Common) {
  const query = useContact(id);
  const del = useDeleteContact();
  return (
    <DeleteFlow
      dialog={query.data ? contactDelete(query.data) : null}
      loadError={query.isError ? errorMessage(query.error) : null}
      remove={() => del.mutateAsync(id)}
      doneMessage="Contact deleted."
      onClose={onClose}
      onDone={onDone}
    />
  );
}

export function DeleteDeal({ id, onClose, onDone }: Common) {
  const query = useDeal(id);
  const del = useDeleteDeal();
  return (
    <DeleteFlow
      dialog={query.data ? dealDelete(query.data) : null}
      loadError={query.isError ? errorMessage(query.error) : null}
      remove={() => del.mutateAsync(id)}
      doneMessage="Deal deleted."
      onClose={onClose}
      onDone={onDone}
    />
  );
}

export function DeleteActivity({ id, description, onClose, onDone }: Common & { description: string }) {
  const del = useDeleteActivity();
  return (
    <DeleteFlow
      dialog={activityDelete({ description })}
      remove={() => del.mutateAsync(id)}
      doneMessage="Activity deleted."
      onClose={onClose}
      onDone={onDone}
    />
  );
}
