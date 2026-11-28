import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useContacts, useCreateDeal, useMeta, useOrganizations, useUpdateDeal } from "../api/hooks";
import type { Contact, Deal, OrganizationRow, Stage } from "../api/types";
import { Field, inputProps } from "../components/Field";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { centsToInput, parseDollars } from "../lib/format";
import { contactsForOrganization, dealSchema, type DealForm } from "../lib/validation";
import { PanelLoader } from "./PanelLoader";
import { applyServerErrors } from "./serverErrors";

interface Props {
  deal?: Deal;
  /** For a new deal: starting values, for example from an organization page or a pipeline column. */
  defaults?: { organizationId?: number; contactId?: number; stage?: Stage };
  /** The stage cannot be changed in the form (adding straight into a pipeline column). */
  stageFixed?: boolean;
  onClose: () => void;
}

const DEFAULT_PROBABILITY: Record<Stage, number> = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 };

/** Waits for organizations, contacts and stages, so pre-filled choices have their options when the form mounts. */
export function DealFormPanel(props: Props) {
  const meta = useMeta();
  const orgs = useOrganizations();
  const contacts = useContacts();
  return (
    <PanelLoader title={props.deal ? "Edit deal" : "Add deal"} queries={[meta, orgs, contacts]} onClose={props.onClose}>
      {() => (
        <DealFormBody
          {...props}
          stages={meta.data!.stages.map((s) => s.name)}
          organizations={orgs.data!}
          contacts={contacts.data!}
        />
      )}
    </PanelLoader>
  );
}

interface Lists {
  stages: Stage[];
  organizations: OrganizationRow[];
  contacts: Contact[];
}

function DealFormBody({ deal, defaults, stageFixed, onClose, stages, organizations, contacts }: Props & Lists) {
  const editing = Boolean(deal);
  const create = useCreateDeal();
  const update = useUpdateDeal(deal?.id ?? 0);
  const { notify } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const startStage: Stage = deal?.stage ?? defaults?.stage ?? "New";
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<DealForm>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: String(deal?.organization_id ?? defaults?.organizationId ?? ""),
      contact_id: String(deal?.contact_id ?? defaults?.contactId ?? ""),
      stage: startStage,
      value: deal ? centsToInput(deal.value_cents) : "",
      probability: String(deal?.probability ?? DEFAULT_PROBABILITY[startStage]),
      close_date: deal?.close_date ?? "",
    },
  });

  const organizationId = watch("organization_id");
  const contactId = watch("contact_id");
  const stage = watch("stage");
  const choices = contactsForOrganization(contacts, organizationId);

  // A contact from another organization can't stay selected.
  useEffect(() => {
    if (contactId && !choices.some((c) => String(c.id) === contactId)) {
      setValue("contact_id", "");
    }
  }, [organizationId]); // eslint-disable-line react-hooks/exhaustive-deps

  // New deals: the probability follows the stage until it is typed by hand.
  useEffect(() => {
    if (!editing && !dirtyFields.probability) setValue("probability", String(DEFAULT_PROBABILITY[stage]));
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body: Record<string, unknown> = {
      name: values.name,
      organization_id: Number(values.organization_id),
      contact_id: Number(values.contact_id),
      stage: values.stage,
      value_cents: parseDollars(values.value),
      probability: Number(values.probability),
      close_date: values.close_date,
    };
    try {
      if (editing) await update.mutateAsync(body);
      else await create.mutateAsync(body);
      notify(editing ? "Deal saved." : "Deal added.");
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, { value_cents: "value" }));
    }
  });

  return (
    <SidePanel title={editing ? "Edit deal" : "Add deal"} description="Fields marked * are required." onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        <Field label="Name" htmlFor="deal-name" required error={errors.name?.message}>
          <input {...inputProps("deal-name", errors.name?.message)} {...register("name")} autoComplete="off" />
        </Field>
        <Field label="Organization" htmlFor="deal-org" required error={errors.organization_id?.message}>
          <select {...inputProps("deal-org", errors.organization_id?.message)} {...register("organization_id")}>
            <option value="">Choose an organization</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Main contact"
          htmlFor="deal-contact"
          required
          error={errors.contact_id?.message}
          hint={organizationId ? undefined : "Choose an organization first."}
        >
          <select {...inputProps("deal-contact", errors.contact_id?.message)} {...register("contact_id")} disabled={!organizationId}>
            <option value="">Choose a contact</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="two-cols">
          <Field label="Stage" htmlFor="deal-stage" required error={errors.stage?.message}>
            {stageFixed ? (
              // Adding into a pipeline column: the stage is fixed. A disabled select would be left out of
              // the submitted values, so show it read-only and keep the value in the form state.
              <input id="deal-stage" value={stage} readOnly aria-readonly="true" />
            ) : (
              <select {...inputProps("deal-stage", errors.stage?.message)} {...register("stage")}>
                {stages.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Value (USD)" htmlFor="deal-value" required error={errors.value?.message}>
            <input {...inputProps("deal-value", errors.value?.message)} {...register("value")} inputMode="decimal" autoComplete="off" />
          </Field>
        </div>
        <div className="two-cols">
          <Field
            label="Probability (%)"
            htmlFor="deal-probability"
            error={errors.probability?.message}
            hint={editing ? "Resets to the stage default when the stage changes." : undefined}
          >
            <input {...inputProps("deal-probability", errors.probability?.message)} {...register("probability")} inputMode="numeric" autoComplete="off" />
          </Field>
          <Field label="Close date" htmlFor="deal-close" required error={errors.close_date?.message}>
            <input {...inputProps("deal-close", errors.close_date?.message)} {...register("close_date")} type="date" />
          </Field>
        </div>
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
