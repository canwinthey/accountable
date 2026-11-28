import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { applyMove } from "../lib/board";
import { api, errorMessage } from "./client";
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Meta,
  Organization,
  OrganizationDetail,
  OrganizationRow,
  Stage,
} from "./types";

export const keys = {
  meta: ["meta"] as const,
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organization", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contact", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deal", id] as const,
  dashboard: ["dashboard"] as const,
};

export const useMeta = () => useQuery({ queryKey: keys.meta, queryFn: () => api.get<Meta>("/meta"), staleTime: Infinity });
export const useOrganizations = () =>
  useQuery({ queryKey: keys.organizations, queryFn: () => api.get<OrganizationRow[]>("/organizations") });
export const useOrganization = (id: number) =>
  useQuery({ queryKey: keys.organization(id), queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`) });
export const useContacts = () => useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>("/contacts") });
export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
export const useDeals = () => useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>("/deals") });
export const useDeal = (id: number) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<DealDetail>(`/deals/${id}`) });
export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>("/dashboard"), gcTime: 0 });

/** After any change the backend is the source of truth, so every cached query is refreshed. */
function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries();
}

function useSave<TBody, TResult>(send: (body: TBody) => Promise<TResult>) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: send, onSuccess: invalidate });
}

export const useCreateOrganization = () =>
  useSave((body: Record<string, unknown>) => api.post<Organization>("/organizations", body));
export const useUpdateOrganization = (id: number) =>
  useSave((body: Record<string, unknown>) => api.patch<Organization>(`/organizations/${id}`, body));
/**
 * Delete, then refresh everything except the deleted record's own detail query. Refreshing that one
 * would ask the server for a record that no longer exists (a 404 in the console) while its page or
 * delete dialog is still on screen.
 */
function useDelete(path: string, detailKey: (id: number) => readonly unknown[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`${path}/${id}`),
    onSuccess: (_result, id) => {
      const gone = JSON.stringify(detailKey(id));
      return client.invalidateQueries({ predicate: (query) => JSON.stringify(query.queryKey) !== gone });
    },
  });
}

export const useDeleteOrganization = () => useDelete("/organizations", keys.organization);

export const useCreateContact = () => useSave((body: Record<string, unknown>) => api.post<Contact>("/contacts", body));
export const useUpdateContact = (id: number) =>
  useSave((body: Record<string, unknown>) => api.patch<Contact>(`/contacts/${id}`, body));
export const useDeleteContact = () => useDelete("/contacts", keys.contact);

export const useCreateDeal = () => useSave((body: Record<string, unknown>) => api.post<Deal>("/deals", body));
export const useUpdateDeal = (id: number) =>
  useSave((body: Record<string, unknown>) => api.patch<Deal>(`/deals/${id}`, body));
export const useDeleteDeal = () => useDelete("/deals", keys.deal);

export interface MoveRequest {
  id: number;
  stage: Stage;
  position: number;
}

/**
 * Move a card (P4 to P6). The deals cache is updated at once, so the board and its totals change
 * before the server answers. Requests go out one at a time in drop order, and on a failure the
 * cache from before that drop is restored and the error is passed to `onError`.
 */
export function useMoveDeal(onError: (message: string) => void) {
  const client = useQueryClient();
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  return useCallback(
    (move: MoveRequest) => {
      const before = client.getQueryData<Deal[]>(keys.deals);
      if (!before) return;
      client.setQueryData<Deal[]>(keys.deals, applyMove(before, move.id, move.stage, move.position));

      queue.current = queue.current.then(async () => {
        try {
          const result = await api.post<{ deals: Deal[] }>(`/deals/${move.id}/move`, {
            stage: move.stage,
            position: move.position,
          });
          const answered = new Map(result.deals.map((d) => [d.id, d]));
          client.setQueryData<Deal[]>(keys.deals, (current) => current?.map((d) => answered.get(d.id) ?? d));
          // Other screens read the same data (detail pages, dashboard); refresh them when they are next shown.
          client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "deals" });
        } catch (error) {
          client.setQueryData<Deal[]>(keys.deals, before);
          onError(errorMessage(error));
          client.invalidateQueries({ queryKey: keys.deals });
        }
      });
    },
    [client, onError],
  );
}

export const useCreateActivity = () =>
  useSave((body: Record<string, unknown>) => api.post<Activity>("/activities", body));
export const useUpdateActivity = () =>
  useSave((args: { id: number; body: Record<string, unknown> }) =>
    api.patch<Activity>(`/activities/${args.id}`, args.body),
  );
export const useDeleteActivity = () => useSave((id: number) => api.delete(`/activities/${id}`));
