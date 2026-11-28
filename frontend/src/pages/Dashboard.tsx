import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { parseISO } from "date-fns";
import { errorMessage } from "../api/client";
import { useDashboard, useUpdateActivity } from "../api/hooks";
import type { Activity, Dashboard as DashboardData, FunnelStep } from "../api/types";
import { PageHeader, QueryGate } from "../components/Layout";
import { useToast } from "../components/Toast";
import { ACTIVITY_LABELS, formatAxis, formatDate, formatLongDate, formatMoney, formatMonth, plural } from "../lib/format";
import { format } from "date-fns";

const SEA_GREEN = "#06d6a0";
const CERULEAN = "#118ab2";
const RASPBERRY = "#ef476f";
const GRID = "#e3eaec";
const AXIS_TEXT = "#4b6b77";
const FOLLOW_UPS_SHOWN = 8;

export default function Dashboard() {
  const query = useDashboard();
  return (
    <>
      <PageHeader title="Dashboard" subtitle={query.data ? formatLongDate(parseISO(query.data.today)) : undefined} />
      <QueryGate query={query}>{(data) => <DashboardBody data={data} />}</QueryGate>
    </>
  );
}

function DashboardBody({ data }: { data: DashboardData }) {
  const { summary, months } = data;
  const first = months[0] ? formatMonth(months[0].month) : "";
  const last = months.length ? formatMonth(months[months.length - 1].month) : "";
  const lastExpected = data.expected_by_month[data.expected_by_month.length - 1]?.label ?? "";

  return (
    <div className="stack">
      <section className="tiles" aria-label="Summary">
        <Tile label="Open pipeline" value={formatMoney(summary.open_value_cents)} note={plural(summary.open_deals, "open deal")} />
        <Tile label="Expected revenue" value={formatMoney(summary.expected_cents)} note="Value x probability" />
        <Tile label="Won, last 6 months" value={formatMoney(summary.won_value_cents)} note={`${first} to ${last}`} />
        <Tile label="Deals won" value={String(summary.won_deals)} note="Last 6 months" />
        <Tile label="Late deals" value={String(summary.late_deals)} note="Past their close date" late />
      </section>

      <div className="grid-2">
        <RevenueChart data={data} />
        <DealsWonChart data={data} />
      </div>
      <div className="grid-2">
        <Funnel funnel={data.funnel} />
        <ExpectedChart data={data} lastLabel={lastExpected} />
      </div>
      <div className="grid-2">
        <FollowUps items={data.follow_ups} />
        <RecentActivity items={data.recent} today={data.today} />
      </div>
    </div>
  );
}

function Tile({ label, value, note, late }: { label: string; value: string; note: string; late?: boolean }) {
  return (
    <div className={`tile${late ? " late" : ""}`}>
      <div className="tile-label">{label}</div>
      <div className="tile-value mono">{value}</div>
      <div className="tile-note">{note}</div>
    </div>
  );
}

function ChartPanel({
  title,
  caption,
  summary,
  children,
}: {
  title: string;
  caption: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel" aria-label={title}>
      <h2>{title}</h2>
      <p className="caption">{caption}</p>
      {children}
      <div className="sr-only">{summary}</div>
    </section>
  );
}

const axisTick = { fill: AXIS_TEXT, fontSize: 11, fontFamily: "var(--font-mono)" };

function moneyTooltip(valueDollars: unknown): string {
  return formatMoney(Math.round(Number(valueDollars) * 100));
}

function RevenueChart({ data }: { data: DashboardData }) {
  const points = data.months.map((m) => ({ label: formatMonth(m.month), revenue: m.revenue_cents / 100 }));
  const lastIndex = points.length - 1;
  return (
    <ChartPanel
      title="Revenue won by month"
      caption={`Won deals by close date, last ${points.length} months. Axis in USD.`}
      summary={
        <table>
          <caption>Revenue won by month</caption>
          <tbody>
            {data.months.map((m) => (
              <tr key={m.month}>
                <th>{formatMonth(m.month)}</th>
                <td>{formatMoney(m.revenue_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="chart" role="img" aria-label="Line chart of revenue won by month">
        <ResponsiveContainer width="100%" height={230}>
          <AreaChart data={points} margin={{ top: 22, right: 70, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} padding={{ left: 14, right: 14 }} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={formatAxis} width={44} />
            <Tooltip formatter={(v) => moneyTooltip(v)} labelFormatter={(l) => String(l)} />
            <Area
              type="linear"
              dataKey="revenue"
              name="Revenue won"
              stroke={SEA_GREEN}
              strokeWidth={2.5}
              fill={SEA_GREEN}
              fillOpacity={0.15}
              isAnimationActive={false}
              dot={{ r: 4, fill: "#fff", stroke: SEA_GREEN, strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            >
              <LabelList
                dataKey="revenue"
                position="top"
                content={(props) => {
                  const { x, y, index, value } = props as { x: number; y: number; index: number; value: number };
                  if (index !== lastIndex) return null;
                  return (
                    <text x={Number(x) + 10} y={Number(y) + 4} textAnchor="start" fontSize={11} fontFamily="var(--font-mono)" fill="#073b4c">
                      {formatMoney(Math.round(Number(value) * 100)).replace(" USD", "")}
                    </text>
                  );
                }}
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}

function DealsWonChart({ data }: { data: DashboardData }) {
  const points = data.months.map((m) => ({ label: formatMonth(m.month), deals: m.deals }));
  return (
    <ChartPanel
      title="Deals won by month"
      caption={`Number of deals closed as Won, last ${points.length} months.`}
      summary={
        <table>
          <caption>Deals won by month</caption>
          <tbody>
            {data.months.map((m) => (
              <tr key={m.month}>
                <th>{formatMonth(m.month)}</th>
                <td>{plural(m.deals, "deal")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="chart" role="img" aria-label="Bar chart of deals won by month">
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={points} margin={{ top: 22, right: 18, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} width={44} />
            <Tooltip formatter={(v) => plural(Number(v), "deal")} cursor={{ fill: "rgba(7,59,76,0.05)" }} />
            <Bar dataKey="deals" name="Deals won" fill={CERULEAN} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
              <LabelList dataKey="deals" position="top" fontSize={11} fontFamily="var(--font-mono)" fill="#073b4c" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}

function Funnel({ funnel }: { funnel: FunnelStep[] }) {
  const max = Math.max(...funnel.map((s) => s.value_cents), 1);
  return (
    <section className="panel" aria-label="Pipeline funnel">
      <h2>Pipeline funnel</h2>
      <p className="caption">Deals at each stage or later. Lost deals are left out.</p>
      <ol className="funnel">
        {funnel.map((step) => (
          <li key={step.stage}>
            <div
              className={`funnel-bar stage-${step.stage.toLowerCase()}`}
              style={{ width: `${Math.max((step.value_cents / max) * 100, 14)}%` }}
              title={`${step.stage}: ${plural(step.deals, "deal")}, ${formatMoney(step.value_cents)}`}
            >
              <span className="funnel-name">{step.stage}</span>
              <span className="funnel-count">{plural(step.deals, "deal")}</span>
            </div>
            <div className="funnel-value mono">{formatMoney(step.value_cents)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ExpectedChart({ data, lastLabel }: { data: DashboardData; lastLabel: string }) {
  const points = data.expected_by_month.map((b) => ({
    label: b.label,
    expected: b.expected_cents / 100,
    late: b.late,
    deals: b.deals,
  }));
  const beyond = data.expected_beyond_deals;
  return (
    <ChartPanel
      title="Expected revenue by close month"
      caption={`Open deals, value x probability. Axis in USD. Deals closing after ${lastLabel} are not shown${
        beyond ? ` (${plural(beyond, "deal")})` : ""
      }.`}
      summary={
        <table>
          <caption>Expected revenue by close month</caption>
          <tbody>
            {data.expected_by_month.map((b) => (
              <tr key={b.key}>
                <th>{b.label}</th>
                <td>{formatMoney(b.expected_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="chart" role="img" aria-label="Bar chart of expected revenue by close month">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={points} margin={{ top: 22, right: 18, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={formatAxis} width={44} />
            <Tooltip
              formatter={(v, _name, item) => [
                `${moneyTooltip(v)} (${plural((item?.payload as { deals: number }).deals, "deal")})`,
                "Expected",
              ]}
              cursor={{ fill: "rgba(7,59,76,0.05)" }}
            />
            <Bar dataKey="expected" name="Expected revenue" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
              {points.map((p) => (
                <Cell key={p.label} fill={p.late ? RASPBERRY : SEA_GREEN} />
              ))}
              <LabelList
                dataKey="expected"
                position="top"
                fontSize={11}
                fontFamily="var(--font-mono)"
                fill="#073b4c"
                formatter={(v: unknown) => formatAxisPrecise(Number(v))}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}

/** Bar labels: 14200 -> "14.2k", 9205 -> "9.205k", 0 -> "0". */
function formatAxisPrecise(dollars: number): string {
  if (dollars === 0) return "0";
  if (dollars >= 1000) return `${Number((dollars / 1000).toFixed(3))}k`;
  return String(Math.round(dollars));
}

function ownerLink(a: Activity): ReactNode {
  if (a.deal_id) return <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>;
  if (a.contact_id) return <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>;
  return null;
}

function FollowUps({ items }: { items: Activity[] }) {
  const [expanded, setExpanded] = useState(false);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const update = useUpdateActivity();
  const { notify } = useToast();

  const visible = items.filter((a) => !ticked.has(a.id));
  const shown = expanded ? visible : visible.slice(0, FOLLOW_UPS_SHOWN);

  async function done(a: Activity) {
    setTicked((set) => new Set(set).add(a.id)); // Leaves the list straight away.
    try {
      await update.mutateAsync({ id: a.id, body: { done: true } });
    } catch (error) {
      setTicked((set) => {
        const next = new Set(set);
        next.delete(a.id);
        return next;
      });
      notify(errorMessage(error), "error");
    }
  }

  return (
    <section className="panel" aria-label="Follow-ups">
      <h2>Follow-ups</h2>
      <p className="caption">Overdue first, then upcoming.</p>
      {visible.length === 0 ? (
        <p className="empty">
          <span className="serif">Nothing to follow up.</span>
          Add a follow-up date when you log an activity and it will show here.
        </p>
      ) : (
        <ul className="rows">
          {shown.map((a) => (
            <li key={a.id} className="row">
              <input
                type="checkbox"
                className="row-check"
                checked={false}
                onChange={() => done(a)}
                aria-label={`Done: ${a.description}`}
              />
              <div className="row-main">
                <div className={a.is_overdue ? "row-title strong" : "row-title"}>{a.description}</div>
                <div className="row-sub">{ownerLink(a)}</div>
              </div>
              {a.is_overdue ? (
                <span className="row-date overdue mono">
                  {a.days_overdue} {a.days_overdue === 1 ? "day" : "days"} overdue
                </span>
              ) : (
                <span className="row-date mono">{format(parseISO(a.follow_up_date!), "MMM d")}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!expanded && visible.length > FOLLOW_UPS_SHOWN ? (
        <button className="link-btn show-all" type="button" onClick={() => setExpanded(true)}>
          Show all {visible.length}
        </button>
      ) : null}
    </section>
  );
}

function when(a: Activity, today: string): string {
  const moment = parseISO(a.occurred_at);
  if (format(moment, "yyyy-MM-dd") === today) return `Today, ${format(moment, "HH:mm")}`;
  return format(moment, "MMM d");
}

function RecentActivity({ items, today }: { items: Activity[]; today: string }) {
  return (
    <section className="panel" aria-label="Recent activity">
      <h2>Recent activity</h2>
      <p className="caption">Latest notes, calls, emails and stage changes.</p>
      {items.length === 0 ? (
        <p className="empty">
          <span className="serif">Nothing logged yet.</span>
          Notes, calls and emails you log will show here.
        </p>
      ) : (
        <ul className="rows">
          {items.map((a) => (
            <li key={a.id} className="row">
              <span className={`tag tag-${a.type}`}>{ACTIVITY_LABELS[a.type]}</span>
              <div className="row-main">
                <div className="row-title">{a.description}</div>
                <div className="row-sub">{ownerLink(a)}</div>
              </div>
              <span className="row-date mono" title={formatDate(a.occurred_at.slice(0, 10))}>
                {when(a, today)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
