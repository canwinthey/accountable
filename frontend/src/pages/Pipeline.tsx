import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDeals, useMoveDeal } from "../api/hooks";
import type { Deal, Stage } from "../api/types";
import { StageChip } from "../components/Badges";
import { PageHeader, QueryGate } from "../components/Layout";
import { useToast } from "../components/Toast";
import { DealFormPanel } from "../forms/DealFormPanel";
import { boardSummary, groupByStage, totalsOf } from "../lib/board";
import { formatMoney, formatShortDate, initials } from "../lib/format";
import { STAGES } from "../lib/stages";

interface NewDeal {
  stage: Stage;
  fixed: boolean;
}

export default function Pipeline() {
  const query = useDeals();
  const [adding, setAdding] = useState<NewDeal | null>(null);

  return (
    <>
      <PageHeader title="Pipeline" subtitle="Drag a card to change its stage">
        <button className="btn primary" type="button" onClick={() => setAdding({ stage: "New", fixed: false })}>
          + Add deal
        </button>
      </PageHeader>
      <QueryGate query={query}>
        {(deals) => (
          <>
            <SummaryStrip deals={deals} />
            <Board deals={deals} onAdd={(stage) => setAdding({ stage, fixed: true })} />
          </>
        )}
      </QueryGate>
      {adding ? (
        <DealFormPanel defaults={{ stage: adding.stage }} stageFixed={adding.fixed} onClose={() => setAdding(null)} />
      ) : null}
    </>
  );
}

const STAGE_COLOR: Record<Stage, string> = {
  New: "var(--stage-new-bg)",
  Qualified: "var(--stage-qualified-bg)",
  Proposal: "var(--stage-proposal-bg)",
  Negotiation: "var(--stage-negotiation-bg)",
  Won: "var(--stage-won-bg)",
  Lost: "var(--stage-lost-bg)",
};

function SummaryStrip({ deals }: { deals: Deal[] }) {
  const summary = useMemo(() => boardSummary(deals), [deals]);
  const total = summary.openValueByStage.reduce((sum, s) => sum + s.value_cents, 0);
  const description = summary.openValueByStage.map((s) => `${s.stage} ${formatMoney(s.value_cents)}`).join(", ");
  return (
    <section className="panel strip" aria-label="Pipeline totals">
      <dl className="strip-figures">
        <div>
          <dt>Open value</dt>
          <dd className="mono big" data-testid="open-value">{formatMoney(summary.open.value_cents)}</dd>
        </div>
        <div>
          <dt>Expected revenue</dt>
          <dd className="mono big" data-testid="expected-revenue">{formatMoney(summary.open.expected_cents)}</dd>
        </div>
        <div>
          <dt>Open deals</dt>
          <dd className="mono big" data-testid="open-deals">{summary.open.count}</dd>
        </div>
        <div>
          <dt>Average deal</dt>
          <dd className="mono big">{formatMoney(summary.averageCents)}</dd>
        </div>
        <div>
          <dt>Late deals</dt>
          <dd className="mono big late-text" data-testid="late-deals">{summary.lateDeals}</dd>
        </div>
      </dl>
      <div className="strip-bar">
        <div className="stacked" role="img" aria-label={`Open value by stage: ${description}`}>
          {summary.openValueByStage.map((s) => (
            <span
              key={s.stage}
              title={`${s.stage}: ${formatMoney(s.value_cents)}`}
              style={{ width: `${total ? (s.value_cents / total) * 100 : 0}%`, background: STAGE_COLOR[s.stage] }}
            />
          ))}
        </div>
        <div className="caption">Open value by stage</div>
      </div>
    </section>
  );
}

function Board({ deals, onAdd }: { deals: Deal[]; onAdd: (stage: Stage) => void }) {
  const { notify } = useToast();
  const onError = useCallback((message: string) => notify(`Could not move the deal. ${message}`, "error"), [notify]);
  const move = useMoveDeal(onError);
  const columns = useMemo(() => groupByStage(deals), [deals]);

  function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    move({ id: Number(draggableId), stage: destination.droppableId as Stage, position: destination.index });
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="board" aria-label="Pipeline board">
        {STAGES.map((stage) => (
          <Lane key={stage} stage={stage} deals={columns[stage]} onAdd={() => onAdd(stage)} />
        ))}
      </div>
    </DragDropContext>
  );
}

function Lane({ stage, deals, onAdd }: { stage: Stage; deals: Deal[]; onAdd: () => void }) {
  const totals = totalsOf(deals);
  const closed = stage === "Won" || stage === "Lost";
  return (
    <section className={`lane${closed ? " closed" : ""}`} aria-label={`${stage} column`} data-stage={stage}>
      <header className="lane-head">
        <div className="lane-title">
          <StageChip stage={stage} />
          <span className="mono lane-count" data-testid={`count-${stage}`}>
            {totals.count} {totals.count === 1 ? "deal" : "deals"}
          </span>
        </div>
        <dl className="lane-totals">
          <dt>Value</dt>
          <dd className="mono" data-testid={`value-${stage}`}>{formatMoney(totals.value_cents)}</dd>
          <dt>Expected</dt>
          <dd className="mono" data-testid={`expected-${stage}`}>{formatMoney(totals.expected_cents)}</dd>
        </dl>
      </header>
      <Droppable droppableId={stage}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`lane-cards${snapshot.isDraggingOver ? " over" : ""}`}
          >
            {deals.length === 0 && !snapshot.isDraggingOver ? <p className="lane-empty">No deals</p> : null}
            {deals.map((deal, index) => (
              <Card key={deal.id} deal={deal} index={index} />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
      <button className="lane-add" type="button" onClick={onAdd}>
        + Add deal<span className="sr-only"> to {stage}</span>
      </button>
    </section>
  );
}

function Card({ deal, index }: { deal: Deal; index: number }) {
  const navigate = useNavigate();
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          style={provided.draggableProps.style}
          className="card-slot"
        >
          <article
            className={`deal-card${snapshot.isDragging ? " dragging" : ""}${deal.is_late ? " is-late" : ""}`}
            data-deal-id={deal.id}
            onClick={() => navigate(`/deals/${deal.id}`)}
          >
            <Link to={`/deals/${deal.id}`} className="card-name" onClick={(e) => e.stopPropagation()}>
              {deal.name}
            </Link>
            <div className="card-org">{deal.organization_name}</div>
            <div className="card-value mono">{formatMoney(deal.value_cents)}</div>
            <div className="card-foot">
              <span className="avatar" title={deal.contact_name} aria-label={`Contact ${deal.contact_name}`}>
                {initials(deal.contact_name)}
              </span>
              <span className={`mono${deal.is_late ? " late-text" : ""}`}>{formatShortDate(deal.close_date)}</span>
              {deal.is_late ? (
                <span className="late-pill" title={`${deal.days_late} ${deal.days_late === 1 ? "day" : "days"} late`}>
                  LATE
                </span>
              ) : null}
              <span className="mono card-prob">{deal.probability}%</span>
            </div>
          </article>
        </div>
      )}
    </Draggable>
  );
}
