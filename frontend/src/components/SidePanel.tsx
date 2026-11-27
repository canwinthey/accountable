import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

interface SidePanelProps {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}

/** Right-hand panel for forms. Traps focus and closes with Escape. */
export function SidePanel({ title, description, onClose, children }: SidePanelProps) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="side-panel">
          <Dialog.Title asChild>
            <h2>{title}</h2>
          </Dialog.Title>
          <Dialog.Description className="lead">{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
