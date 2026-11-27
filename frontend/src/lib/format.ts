import { format, parseISO } from "date-fns";

const dollars = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Money always shows its currency: "$12,400 USD", or "$12,400.50 USD" when there are cents. */
export function formatMoney(cents: number): string {
  const negative = cents < 0;
  const value = Math.abs(cents) / 100;
  const text = Number.isInteger(value)
    ? dollars.format(value)
    : new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return `${negative ? "-" : ""}$${text} USD`;
}

/** Short chart axis numbers without currency (axis titles say USD): 12000 -> "12k". */
export function formatAxis(dollarsValue: number): string {
  if (Math.abs(dollarsValue) >= 1_000_000) return `${trim(dollarsValue / 1_000_000)}M`;
  if (Math.abs(dollarsValue) >= 1000) return `${trim(dollarsValue / 1000)}k`;
  return String(Math.round(dollarsValue));
}

function trim(n: number): string {
  return n.toFixed(1).replace(/\.0$/, "");
}

export function formatPercent(value: number): string {
  return `${value}%`;
}

/** A calendar date (YYYY-MM-DD) as "27 Nov 2026". */
export function formatDate(isoDate: string): string {
  return format(parseISO(isoDate), "d MMM yyyy");
}

/** A calendar date without the year, for cards: "27 Nov". */
export function formatShortDate(isoDate: string): string {
  return format(parseISO(isoDate), "d MMM");
}

/** A UTC timestamp in local time: "27 Nov 2026, 14:05". */
export function formatDateTime(isoTimestamp: string): string {
  return format(parseISO(isoTimestamp), "d MMM yyyy, HH:mm");
}

/** "2026-11" as "Nov". */
export function formatMonth(yearMonth: string): string {
  return format(parseISO(`${yearMonth}-01`), "MMM");
}

/** "Friday 27 November 2026". */
export function formatLongDate(date: Date): string {
  return format(date, "EEEE d MMMM yyyy");
}

/** Today's date as YYYY-MM-DD in local time. */
export function todayIso(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

export function initials(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, "").split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}

/** Dollars text from a form ("12,400.50") to integer cents, or null if it is not a valid amount. */
export function parseDollars(text: string): number | null {
  const cleaned = text.replace(/[$,\s]|USD/gi, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** Cents to the text a form shows: 1240050 -> "12400.50". */
export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export const STATUS_LABELS: Record<string, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export const ACTIVITY_LABELS: Record<string, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage",
};

/** UTC timestamp to the value of a datetime-local input (local time): "2026-11-27T14:05". */
export function toLocalInput(isoTimestamp: string): string {
  return format(parseISO(isoTimestamp), "yyyy-MM-dd'T'HH:mm");
}

/** The datetime-local value (local time) to a UTC ISO timestamp. */
export function fromLocalInput(text: string): string {
  return new Date(text).toISOString();
}

export function nowLocalInput(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd'T'HH:mm");
}
