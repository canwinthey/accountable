import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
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
export const useDeleteOrganization = () => useSave((id: number) => api.delete(`/organizations/${id}`));

export const useCreateContact = () => useSave((body: Record<string, unknown>) => api.post<Contact>("/contacts", body));
export const useUpdateContact = (id: number) =>
  useSave((body: Record<string, unknown>) => api.patch<Contact>(`/contacts/${id}`, body));
export const useDeleteContact = () => useSave((id: number) => api.delete(`/contacts/${id}`));

export const useCreateDeal = () => useSave((body: Record<string, unknown>) => api.post<Deal>("/deals", body));
export const useUpdateDeal = (id: number) =>
  useSave((body: Record<string, unknown>) => api.patch<Deal>(`/deals/${id}`, body));
export const useDeleteDeal = () => useSave((id: number) => api.delete(`/deals/${id}`));

export const useCreateActivity = () =>
  useSave((body: Record<string, unknown>) => api.post<Activity>("/activities", body));
export const useUpdateActivity = () =>
  useSave((args: { id: number; body: Record<string, unknown> }) =>
    api.patch<Activity>(`/activities/${args.id}`, args.body),
  );
export const useDeleteActivity = () => useSave((id: number) => api.delete(`/activities/${id}`));
