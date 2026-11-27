import type { ContactStatus, Stage } from "../api/types";
import { formatMoney, STATUS_LABELS } from "../lib/format";

export function StageChip({ stage }: { stage: Stage }) {
  return <span className={`chip stage-${stage.toLowerCase()}`}>{stage}</span>;
}

export function StatusChip({ status }: { status: ContactStatus }) {
  return <span className={`chip status-${status}`}>{STATUS_LABELS[status]}</span>;
}

export function LateBadge({ days }: { days?: number }) {
  return (
    <span className="late-badge" title={days ? `${days} ${days === 1 ? "day" : "days"} late` : undefined}>
      Late
    </span>
  );
}

export function Money({ cents }: { cents: number }) {
  return <span className="mono">{formatMoney(cents)}</span>;
}
