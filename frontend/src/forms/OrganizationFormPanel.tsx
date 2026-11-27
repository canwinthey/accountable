import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useCreateOrganization, useUpdateOrganization } from "../api/hooks";
import type { Organization } from "../api/types";
import { Field, inputProps } from "../components/Field";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { organizationSchema, type OrganizationForm } from "../lib/validation";
import { applyServerErrors } from "./serverErrors";

interface Props {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (saved: Organization) => void;
}

export function OrganizationFormPanel({ organization, onClose, onSaved }: Props) {
  const editing = Boolean(organization);
  const create = useCreateOrganization();
  const update = useUpdateOrganization(organization?.id ?? 0);
  const { notify } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OrganizationForm>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = editing ? await update.mutateAsync(values) : await create.mutateAsync(values);
      notify(editing ? "Organization saved." : "Organization added.");
      onSaved?.(saved);
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError));
    }
  });

  return (
    <SidePanel
      title={editing ? "Edit organization" : "Add organization"}
      description="Fields marked * are required."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        <Field label="Name" htmlFor="org-name" required error={errors.name?.message}>
          <input {...inputProps("org-name", errors.name?.message)} {...register("name")} autoComplete="off" />
        </Field>
        <Field label="Website" htmlFor="org-website" error={errors.website?.message}>
          <input {...inputProps("org-website", errors.website?.message)} {...register("website")} autoComplete="off" />
        </Field>
        <Field label="Industry" htmlFor="org-industry" error={errors.industry?.message}>
          <input {...inputProps("org-industry", errors.industry?.message)} {...register("industry")} autoComplete="off" />
        </Field>
        <Field label="Notes" htmlFor="org-notes" error={errors.notes?.message}>
          <textarea {...inputProps("org-notes", errors.notes?.message)} {...register("notes")} />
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
