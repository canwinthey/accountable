import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useCreateActivity, useUpdateActivity } from "../api/hooks";
import type { Activity } from "../api/types";
import { Field, inputProps } from "../components/Field";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { fromLocalInput, nowLocalInput, toLocalInput } from "../lib/format";
import { activitySchema, type ActivityForm } from "../lib/validation";
import { applyServerErrors } from "./serverErrors";

interface Props {
  activity?: Activity;
  /** For a new activity: exactly one of these. */
  contactId?: number;
  dealId?: number;
  onClose: () => void;
}

export function ActivityFormPanel({ activity, contactId, dealId, onClose }: Props) {
  const editing = Boolean(activity);
  const create = useCreateActivity();
  const update = useUpdateActivity();
  const { notify } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ActivityForm>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: (activity?.type as ActivityForm["type"]) ?? "note",
      description: activity?.description ?? "",
      occurred_at: activity ? toLocalInput(activity.occurred_at) : nowLocalInput(),
      follow_up_date: activity?.follow_up_date ?? "",
      done: activity?.done ?? false,
    },
  });
  const followUp = watch("follow_up_date");

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body: Record<string, unknown> = {
      type: values.type,
      description: values.description,
      occurred_at: fromLocalInput(values.occurred_at),
      follow_up_date: values.follow_up_date || null,
      done: values.follow_up_date ? values.done : false,
    };
    try {
      if (activity) await update.mutateAsync({ id: activity.id, body });
      else await create.mutateAsync({ ...body, contact_id: contactId ?? null, deal_id: dealId ?? null });
      notify(editing ? "Activity saved." : "Activity logged.");
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError));
    }
  });

  return (
    <SidePanel
      title={editing ? "Edit activity" : "Log activity"}
      description="Fields marked * are required."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        <Field label="Type" htmlFor="act-type" required error={errors.type?.message}>
          <select {...inputProps("act-type", errors.type?.message)} {...register("type")}>
            <option value="note">Note</option>
            <option value="call">Call</option>
            <option value="email">Email</option>
          </select>
        </Field>
        <Field label="Description" htmlFor="act-description" required error={errors.description?.message}>
          <textarea {...inputProps("act-description", errors.description?.message)} {...register("description")} />
        </Field>
        <Field label="When it happened" htmlFor="act-when" required error={errors.occurred_at?.message}>
          <input {...inputProps("act-when", errors.occurred_at?.message)} {...register("occurred_at")} type="datetime-local" />
        </Field>
        <Field label="Follow-up date" htmlFor="act-follow" error={errors.follow_up_date?.message} hint="Optional. It shows on the Dashboard until it is done.">
          <input {...inputProps("act-follow", errors.follow_up_date?.message)} {...register("follow_up_date")} type="date" />
        </Field>
        {followUp ? (
          <div className="field inline">
            <input id="act-done" type="checkbox" {...register("done")} />
            <label htmlFor="act-done">Follow-up done</label>
          </div>
        ) : null}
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
