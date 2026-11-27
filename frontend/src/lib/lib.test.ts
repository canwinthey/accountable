import { describe, expect, test } from "vitest";
import type { ContactDetail, DealDetail, OrganizationDetail } from "../api/types";
import { activityDelete, contactDelete, dealDelete, limitNames, organizationDelete } from "./deletion";
import { centsToInput, formatDate, formatDateTime, formatMoney, parseDollars } from "./format";
import { daysLate, isLate } from "./late";
import { matchesSearch, nextSortParam, parseSort } from "./table";
import { activitySchema, contactSchema, contactsForOrganization, dealSchema, organizationSchema } from "./validation";

describe("formatting", () => {
  test("money always shows the currency", () => {
    expect(formatMoney(1_240_000)).toBe("$12,400 USD");
    expect(formatMoney(1_240_050)).toBe("$12,400.50 USD");
    expect(formatMoney(0)).toBe("$0 USD");
  });
  test("dates", () => {
    expect(formatDate("2026-11-27")).toBe("27 Nov 2026");
    expect(formatDateTime("2026-11-27T14:05:00")).toBe("27 Nov 2026, 14:05");
  });
  test("dollar text to cents and back", () => {
    expect(parseDollars("12,400")).toBe(1_240_000);
    expect(parseDollars("$12,400.5 USD")).toBe(1_240_050);
    expect(parseDollars("-5")).toBeNull();
    expect(parseDollars("abc")).toBeNull();
    expect(centsToInput(1_240_050)).toBe("12400.50");
    expect(centsToInput(1_240_000)).toBe("12400");
  });
});

describe("late", () => {
  const today = "2026-11-27";
  test("open deals past their close date are late", () => {
    expect(isLate("Proposal", "2026-11-26", today)).toBe(true);
    expect(daysLate("Proposal", "2026-11-20", today)).toBe(7);
  });
  test("today is not late", () => {
    expect(isLate("Proposal", "2026-11-27", today)).toBe(false);
    expect(daysLate("Proposal", "2026-11-27", today)).toBe(0);
  });
  test("Won and Lost are never late", () => {
    expect(isLate("Won", "2026-01-01", today)).toBe(false);
    expect(isLate("Lost", "2026-01-01", today)).toBe(false);
  });
});

describe("table sort and search", () => {
  test("parse and cycle: ascending, descending, default", () => {
    const def = { id: "close", desc: false };
    expect(parseSort(null, def)).toEqual(def);
    expect(parseSort("name", def)).toEqual({ id: "name", desc: false });
    expect(parseSort("-name", def)).toEqual({ id: "name", desc: true });
    expect(nextSortParam(def, "name")).toBe("name");
    expect(nextSortParam({ id: "name", desc: false }, "name")).toBe("-name");
    expect(nextSortParam({ id: "name", desc: true }, "name")).toBeNull();
  });
  test("search ignores case and looks across texts", () => {
    expect(matchesSearch(["Harbour Spa", "Hotels"], "harbour")).toBe(true);
    expect(matchesSearch(["Harbour Spa", "Hotels"], "HOTEL")).toBe(true);
    expect(matchesSearch(["Harbour Spa"], "cafe")).toBe(false);
    expect(matchesSearch([], "")).toBe(true);
  });
});

describe("form validation", () => {
  test("organization needs a name", () => {
    expect(organizationSchema.safeParse({ name: " ", website: "", industry: "", notes: "" }).success).toBe(false);
    expect(organizationSchema.safeParse({ name: "A", website: "", industry: "", notes: "" }).success).toBe(true);
  });
  test("contact needs name, organization, valid email", () => {
    const base = { name: "Maya", organization_id: "1", email: "", phone: "", job_title: "", status: "lead" };
    expect(contactSchema.safeParse(base).success).toBe(true);
    expect(contactSchema.safeParse({ ...base, organization_id: "" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...base, email: "nope" }).success).toBe(false);
  });
  test("deal value is 0 or more and probability 0 to 100", () => {
    const base = {
      name: "Gift sets",
      organization_id: "1",
      contact_id: "2",
      stage: "New",
      value: "0",
      probability: "10",
      close_date: "2026-12-01",
    };
    expect(dealSchema.safeParse(base).success).toBe(true);
    expect(dealSchema.safeParse({ ...base, value: "-1" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...base, probability: "101" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...base, probability: "100" }).success).toBe(true);
    expect(dealSchema.safeParse({ ...base, contact_id: "" }).success).toBe(false);
    expect(dealSchema.safeParse({ ...base, close_date: "" }).success).toBe(false);
  });
  test("activity needs a description", () => {
    const base = { type: "note", description: "Hi", occurred_at: "2026-11-27T10:00", follow_up_date: "", done: false };
    expect(activitySchema.safeParse(base).success).toBe(true);
    expect(activitySchema.safeParse({ ...base, description: " " }).success).toBe(false);
  });
  test("contact choices are limited to the organization", () => {
    const contacts = [
      { id: 1, organization_id: 1 },
      { id: 2, organization_id: 2 },
    ];
    expect(contactsForOrganization(contacts, "2")).toEqual([{ id: 2, organization_id: 2 }]);
    expect(contactsForOrganization(contacts, "")).toEqual([]);
  });
});

describe("delete dialogs", () => {
  const org = { id: 1, name: "Harbour Spa", contacts: [], deals: [] } as unknown as OrganizationDetail;
  test("organization with nothing linked can be deleted", () => {
    const d = organizationDelete(org);
    expect(d.blocked).toBe(false);
    expect(d.title).toBe("Delete Harbour Spa?");
  });
  test("organization with contacts and deals is blocked and lists them", () => {
    const d = organizationDelete({
      ...org,
      contacts: [{ name: "Maya" }],
      deals: [{ name: "Gift sets" }, { name: "Soap run" }],
    } as unknown as OrganizationDetail);
    expect(d.blocked).toBe(true);
    expect(d.lines[0]).toContain("1 contact and 2 deals");
    expect(d.items).toEqual(["Contact: Maya", "Deal: Gift sets", "Deal: Soap run"]);
  });
  test("long lists are cut at 5 names", () => {
    expect(limitNames(["a", "b", "c", "d", "e", "f", "g"])).toEqual(["a", "b", "c", "d", "e", "and 2 more"]);
  });
  test("contact that is a main contact is blocked", () => {
    const c = { name: "Maya", deals: [{ name: "Gift sets" }], activities: [] } as unknown as ContactDetail;
    expect(contactDelete(c).blocked).toBe(true);
    expect(contactDelete(c).items).toEqual(["Gift sets"]);
  });
  test("contact without deals says its activities go too", () => {
    const c = { name: "Maya", deals: [], activities: [{}, {}, {}] } as unknown as ContactDetail;
    const d = contactDelete(c);
    expect(d.blocked).toBe(false);
    expect(d.lines[0]).toContain("3 activities will be deleted too");
  });
  test("deal says its activities go too", () => {
    const d = dealDelete({ name: "Gift sets", activities: [{}] } as unknown as DealDetail);
    expect(d.lines[0]).toContain("1 activity will be deleted too");
  });
  test("activity asks to confirm", () => {
    expect(activityDelete({ description: "Called" }).blocked).toBe(false);
  });
});
