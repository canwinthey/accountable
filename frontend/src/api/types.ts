export type Stage = "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";
export type UserActivityType = Exclude<ActivityType, "stage_change">;

export interface StageMeta {
  name: Stage;
  default_probability: number;
  open: boolean;
}

export interface Meta {
  stages: StageMeta[];
  contact_statuses: ContactStatus[];
  activity_types: ActivityType[];
  user_activity_types: UserActivityType[];
}

export interface Organization {
  id: number;
  name: string;
  website: string;
  industry: string;
  notes: string;
  created_at: string;
}

export interface OrganizationRow extends Organization {
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
}

export interface Contact {
  id: number;
  organization_id: number;
  organization_name: string;
  name: string;
  email: string;
  phone: string;
  job_title: string;
  status: ContactStatus;
  created_at: string;
}

export interface Deal {
  id: number;
  organization_id: number;
  organization_name: string;
  contact_id: number;
  contact_name: string;
  name: string;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string;
  position: number;
  created_at: string;
  updated_at: string;
  is_open: boolean;
  is_late: boolean;
  days_late: number;
  expected_revenue_cents: number;
}

export interface Activity {
  id: number;
  contact_id: number | null;
  deal_id: number | null;
  contact_name: string | null;
  deal_name: string | null;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  is_overdue: boolean;
  days_overdue: number;
  created_at: string;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  deals: Deal[];
  activities: Activity[];
}

export interface DealDetail extends Deal {
  activities: Activity[];
}

export interface MonthPoint {
  month: string; // YYYY-MM
  revenue_cents: number;
  deals: number;
}

export interface FunnelStep {
  stage: Stage;
  deals: number;
  value_cents: number;
}

export interface ExpectedBucket {
  key: string; // "late" or YYYY-MM
  label: string;
  expected_cents: number;
  deals: number;
  late: boolean;
}

export interface Dashboard {
  today: string;
  summary: {
    open_value_cents: number;
    open_deals: number;
    expected_cents: number;
    won_value_cents: number;
    won_deals: number;
    late_deals: number;
  };
  months: MonthPoint[];
  funnel: FunnelStep[];
  expected_by_month: ExpectedBucket[];
  expected_beyond_deals: number;
  follow_ups: Activity[];
  recent: Activity[];
}
