import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useCreateContact, useOrganizations, useUpdateContact } from "../api/hooks";
import type { Contact, OrganizationRow } from "../api/types";
import { Field, inputProps } from "../components/Field";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { STATUS_LABELS } from "../lib/format";
import { contactSchema, type ContactForm } from "../lib/validation";
import { PanelLoader } from "./PanelLoader";
import { applyServerErrors } from "./serverErrors";

interface Props {
  contact?: Contact;
  /** Pre-fills the organization for a new contact (from an organization page). */
  organizationId?: number;
  onClose: () => void;
}

/** Waits for the organization list, so a pre-filled organization has its option when the form mounts. */
export function ContactFormPanel(props: Props) {
  const orgs = useOrganizations();
  return (
    <PanelLoader title={props.contact ? "Edit contact" : "Add contact"} queries={[orgs]} onClose={props.onClose}>
      {() => <ContactFormBody {...props} organizations={orgs.data!} />}
    </PanelLoader>
  );
}

function ContactFormBody({ contact, organizationId, onClose, organizations }: Props & { organizations: OrganizationRow[] }) {
  const editing = Boolean(contact);
  const create = useCreateContact();
  const update = useUpdateContact(contact?.id ?? 0);
  const { notify } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: contact?.name ?? "",
      organization_id: String(contact?.organization_id ?? organizationId ?? ""),
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      job_title: contact?.job_title ?? "",
      status: contact?.status ?? "lead",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body = { ...values, organization_id: Number(values.organization_id) };
    try {
      if (editing) await update.mutateAsync(body);
      else await create.mutateAsync(body);
      notify(editing ? "Contact saved." : "Contact added.");
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError));
    }
  });

  return (
    <SidePanel
      title={editing ? "Edit contact" : "Add contact"}
      description="Fields marked * are required."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        <Field label="Name" htmlFor="contact-name" required error={errors.name?.message}>
          <input {...inputProps("contact-name", errors.name?.message)} {...register("name")} autoComplete="off" />
        </Field>
        <Field label="Organization" htmlFor="contact-org" required error={errors.organization_id?.message}>
          <select {...inputProps("contact-org", errors.organization_id?.message)} {...register("organization_id")}>
            <option value="">Choose an organization</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" htmlFor="contact-status" required error={errors.status?.message}>
          <select {...inputProps("contact-status", errors.status?.message)} {...register("status")}>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Job title" htmlFor="contact-title" error={errors.job_title?.message}>
          <input {...inputProps("contact-title", errors.job_title?.message)} {...register("job_title")} autoComplete="off" />
        </Field>
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <input {...inputProps("contact-email", errors.email?.message)} {...register("email")} type="email" autoComplete="off" />
        </Field>
        <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <input {...inputProps("contact-phone", errors.phone?.message)} {...register("phone")} autoComplete="off" />
        </Field>
        <div className="form-actions">
          <button className="btn primary" type="submit" disabled={isSubmitting}>
            Save
          </button>
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </SidePanel>
  );
}
