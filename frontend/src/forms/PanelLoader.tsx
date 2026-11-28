import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { errorMessage } from "../api/client";
import { SidePanel } from "../components/SidePanel";

interface Props {
  title: string;
  queries: UseQueryResult<unknown>[];
  onClose: () => void;
  children: () => ReactNode;
}

/**
 * Opens the side panel straight away but mounts the form only when its option lists have loaded.
 * A select's default value only sticks if its option exists when the form mounts.
 */
export function PanelLoader({ title, queries, onClose, children }: Props) {
  const failed = queries.find((q) => q.isError);
  if (failed) {
    return (
      <SidePanel title={title} description="The form could not load." onClose={onClose}>
        <p className="form-error" role="alert">
          {errorMessage(failed.error)}
        </p>
        <button className="btn" type="button" onClick={onClose}>
          Close
        </button>
      </SidePanel>
    );
  }
  if (queries.some((q) => q.isPending)) {
    return (
      <SidePanel title={title} description="Loading" onClose={onClose}>
        <p className="empty">Loading</p>
      </SidePanel>
    );
  }
  return <>{children()}</>;
}
