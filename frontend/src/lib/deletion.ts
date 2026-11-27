import type { Activity, ContactDetail, DealDetail, OrganizationDetail } from "../api/types";
import { plural } from "./format";

/** What the delete dialog says. Blocked dialogs only offer Close. */
export interface DeleteDialog {
  blocked: boolean;
  title: string;
  lines: string[];
  items: string[];
  confirmLabel: string;
}

const LIMIT = 5;

export function limitNames(names: string[], limit = LIMIT): string[] {
  if (names.length <= limit) return names;
  return [...names.slice(0, limit), `and ${names.length - limit} more`];
}

export function organizationDelete(org: OrganizationDetail): DeleteDialog {
  const contacts = org.contacts.map((c) => c.name);
  const deals = org.deals.map((d) => d.name);
  if (contacts.length === 0 && deals.length === 0) {
    return {
      blocked: false,
      title: `Delete ${org.name}?`,
      lines: ["This can't be undone."],
      items: [],
      confirmLabel: "Delete",
    };
  }
  const parts = [];
  if (contacts.length) parts.push(plural(contacts.length, "contact"));
  if (deals.length) parts.push(plural(deals.length, "deal"));
  return {
    blocked: true,
    title: `${org.name} can't be deleted`,
    lines: [`It still has ${parts.join(" and ")}. Delete or reassign them first.`],
    items: [...limitNames(contacts).map((n) => withKind(n, "Contact")), ...limitNames(deals).map((n) => withKind(n, "Deal"))],
    confirmLabel: "Delete",
  };
}

function withKind(name: string, kind: string): string {
  return name.startsWith("and ") ? name : `${kind}: ${name}`;
}

export function contactDelete(contact: ContactDetail): DeleteDialog {
  if (contact.deals.length > 0) {
    return {
      blocked: true,
      title: `${contact.name} can't be deleted`,
      lines: [
        `${contact.name} is the main contact on ${plural(contact.deals.length, "deal")}. Change their contact first.`,
      ],
      items: limitNames(contact.deals.map((d) => d.name)),
      confirmLabel: "Delete",
    };
  }
  const n = contact.activities.length;
  return {
    blocked: false,
    title: `Delete ${contact.name}?`,
    lines: [n > 0 ? `Their ${plural(n, "activity", "activities")} will be deleted too. This can't be undone.` : "This can't be undone."],
    items: [],
    confirmLabel: "Delete",
  };
}

export function dealDelete(deal: DealDetail): DeleteDialog {
  const n = deal.activities.length;
  return {
    blocked: false,
    title: `Delete ${deal.name}?`,
    lines: [n > 0 ? `Its ${plural(n, "activity", "activities")} will be deleted too. This can't be undone.` : "This can't be undone."],
    items: [],
    confirmLabel: "Delete",
  };
}

export function activityDelete(activity: Pick<Activity, "description">): DeleteDialog {
  const text = activity.description.length > 60 ? `${activity.description.slice(0, 57)}...` : activity.description;
  return {
    blocked: false,
    title: "Delete this activity?",
    lines: [`"${text}" will be removed. This can't be undone.`],
    items: [],
    confirmLabel: "Delete",
  };
}

