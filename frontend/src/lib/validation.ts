import { z } from "zod";
import { parseDollars } from "./format";

const required = (message: string) => z.string().trim().min(1, message);

export const organizationSchema = z.object({
  name: required("Enter a name."),
  website: z.string().trim(),
  industry: z.string().trim(),
  notes: z.string().trim(),
});
export type OrganizationForm = z.infer<typeof organizationSchema>;

export const contactSchema = z.object({
  name: required("Enter a name."),
  organization_id: required("Choose an organization."),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Enter a valid email address."),
  phone: z.string().trim(),
  job_title: z.string().trim(),
  status: z.enum(["lead", "qualified", "customer"], { message: "Choose a status." }),
});
export type ContactForm = z.infer<typeof contactSchema>;

export const dealSchema = z.object({
  name: required("Enter a name."),
  organization_id: required("Choose an organization."),
  contact_id: required("Choose a main contact."),
  stage: z.enum(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"], { message: "Choose a stage." }),
  value: z
    .string()
    .trim()
    .refine((v) => parseDollars(v) !== null, "Enter an amount of 0 or more, such as 12,400."),
  probability: z
    .string()
    .trim()
    .refine((v) => /^\d{1,3}$/.test(v) && Number(v) <= 100, "Enter a whole number from 0 to 100."),
  close_date: required("Choose a close date."),
});
export type DealForm = z.infer<typeof dealSchema>;

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"], { message: "Choose a type." }),
  description: required("Describe what happened."),
  occurred_at: required("Choose when it happened."),
  follow_up_date: z.string().trim(),
  done: z.boolean(),
});
export type ActivityForm = z.infer<typeof activitySchema>;

/** Contacts offered for a deal: only those of the chosen organization. */
export function contactsForOrganization<T extends { organization_id: number }>(
  contacts: T[],
  organizationId: string | number,
): T[] {
  if (organizationId === "" || organizationId === undefined) return [];
  return contacts.filter((c) => c.organization_id === Number(organizationId));
}
