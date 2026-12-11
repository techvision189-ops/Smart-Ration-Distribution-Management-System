export type UserRole = 'admin' | 'shop_owner' | 'customer';
export type LangCode = 'en' | 'kn' | 'hi';

export interface GovConnectionStatus {
  connected: boolean;
  statusMessage: string;
  dataLabel: string;
  disclaimer: string;
  sourceName: string;
  sourcePortalUrl: string;
  lastUpdatedAt: string;
  detailMessage: string;
}

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  shop_id: number | null;
  shop_code?: string | null;
  shop_name?: string | null;
  district_name?: string | null;
  taluk_name?: string | null;
  village_name?: string | null;
  beneficiary_id?: number | null;
  ration_card_no?: string | null;
  card_type?: 'AAY' | 'BPL' | 'APL' | null;
  preferred_lang?: LangCode;
}

export interface District {
  id: number;
  name: string;
  code: string;
  region: string;
  taluk_count?: number;
  village_count?: number;
  shop_count?: number;
}

export interface Taluk {
  id: number;
  district_id: number;
  district_name?: string;
  name: string;
  code: string;
  village_count?: number;
  shop_count?: number;
}

export interface Village {
  id: number;
  district_id: number;
  taluk_id?: number | null;
  district_name?: string;
  taluk_name?: string;
  name: string;
  pincode: string;
  shop_count?: number;
}

export interface Shop {
  id: number;
  shop_code: string;
  name: string;
  district_id: number;
  taluk_id?: number | null;
  village_id: number;
  district_name?: string;
  taluk_name?: string;
  village_name?: string;
  pincode?: string;
  address: string;
  max_daily_tokens: number;
  owner_id?: number | null;
  owner_name?: string | null;
  owner_email?: string | null;
  owner_phone?: string | null;
  beneficiary_count?: number;
  status: 'active' | 'inactive';
  created_at?: string;
}

export interface OfficialDistributionRecord {
  id: number;
  month_year: string;
  district_id: number;
  taluk_id: number;
  village_id: number;
  shop_id: number;
  district_name: string;
  district_code?: string;
  taluk_name: string;
  taluk_code?: string;
  village_name: string;
  pincode?: string;
  shop_code: string;
  shop_name: string;
  gov_source_ref: string;
  gov_source_name: string;
  version_number: number;
  distribution_date: string;
  start_time: string;
  end_time: string;
  rice_kg: number;
  wheat_kg: number;
  jowar_kg: number;
  ragi_kg: number;
  sugar_kg: number;
  announcement: string;
  verification_status: 'Verified' | 'Demonstration';
  retrieved_at: string;
  admin_forward_id?: number | null;
  admin_forwarded_at?: string | null;
  admin_forwarded_by?: string | null;
  shop_forward_id?: number | null;
  shop_forwarded_at?: string | null;
  shop_forwarded_by?: string | null;
  shop_recipient_count?: number;
}

export interface GovSyncLog {
  id: number;
  triggered_by_user_id: number | null;
  actor_name: string;
  source_name: string;
  endpoint_url: string;
  gov_reference_id: string;
  sync_status: 'Connected' | 'Unavailable' | 'Unauthorized' | 'ValidationFailed';
  records_processed: number;
  error_message: string;
  synced_at: string;
}

export interface AuditLogEntry {
  id: number;
  actor_user_id: number | null;
  actor_role: string;
  actor_name: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface DemoAccountInfo {
  email: string;
  full_name: string;
  role: UserRole;
  is_activated: number;
  shop_code?: string | null;
  shop_name?: string | null;
  ration_card_no?: string | null;
  card_type?: string | null;
}

export interface AuthStatusResponse {
  adminEmail?: string;
  adminExists?: boolean;
  adminClaimed: boolean;
  adminSetupAuthorized?: boolean;
  adminRequiresInitToken?: boolean;
  adminRecoveryAuthorized?: boolean;
  envAdminPasscodeSet: boolean;
  currentMonth: string;
  demoAccounts: DemoAccountInfo[];
}

export interface ShopOwnerDirectoryAccount {
  owner_id: number;
  full_name: string;
  status: 'active' | 'inactive';
  has_password: boolean;
  shop_id: number | null;
  shop_code: string | null;
  shop_name: string | null;
  district_name: string | null;
  taluk_name: string | null;
  village_name: string | null;
}

export interface StockRow {
  shop_id: number;
  shop_code: string;
  shop_name: string;
  district_id?: number;
  taluk_id?: number | null;
  village_id?: number;
  district_name: string;
  taluk_name?: string;
  village_name: string;
  month_year: string;
  is_submitted: number;
  orig_allocated_rice_kg: number;
  orig_allocated_wheat_kg: number;
  orig_allocated_jowar_kg: number;
  orig_allocated_ragi_kg: number;
  orig_allocated_sugar_kg: number;
  allocated_rice_kg: number;
  allocated_wheat_kg: number;
  allocated_jowar_kg: number;
  allocated_ragi_kg: number;
  allocated_sugar_kg: number;
  distributed_rice_kg: number;
  distributed_wheat_kg: number;
  distributed_jowar_kg: number;
  distributed_ragi_kg: number;
  distributed_sugar_kg: number;
  submitted_by_name: string | null;
  submitted_at: string | null;
  updated_at: string | null;
  shop_entry_submitted: number;
  shop_verified_rice_kg: number;
  shop_verified_wheat_kg: number;
  shop_verified_jowar_kg: number;
  shop_verified_ragi_kg: number;
  shop_verified_sugar_kg: number;
  shop_entry_by_name: string | null;
  shop_entry_at: string | null;
}

export interface StockCorrectionRow {
  id: number;
  target_type: 'gov_allocation' | 'shop_stock_entry';
  shop_id: number;
  shop_code: string;
  shop_name: string;
  district_name: string;
  month_year: string;
  orig_rice_kg: number;
  orig_wheat_kg: number;
  orig_jowar_kg: number;
  orig_ragi_kg: number;
  orig_sugar_kg: number;
  req_rice_kg: number;
  req_wheat_kg: number;
  req_jowar_kg: number;
  req_ragi_kg: number;
  req_sugar_kg: number;
  reason: string;
  requested_by_name: string;
  requested_by_role: string;
  requested_at: string;
  status: 'Pending Authority Review' | 'Approved' | 'Rejected';
  reviewed_by_authority: string;
  review_notes: string;
  reviewed_at: string | null;
}

export interface AuthorityStatus {
  authorityConfigured: boolean;
  envManaged: boolean;
}

export interface StockHistoryRow {
  id: number;
  shop_id: number;
  shop_code: string;
  shop_name: string;
  district_id?: number;
  taluk_id?: number | null;
  district_name: string;
  month_year: string;
  action_type: 'Allocated' | 'Adjusted' | 'Issued' | 'Shop Verified' | 'Correction Approved';
  rice_delta_kg: number;
  wheat_delta_kg: number;
  jowar_delta_kg: number;
  ragi_delta_kg: number;
  sugar_delta_kg: number;
  rice_balance_kg: number;
  wheat_balance_kg: number;
  jowar_balance_kg: number;
  ragi_balance_kg: number;
  sugar_balance_kg: number;
  actor_name: string;
  actor_role: string;
  notes: string;
  created_at: string;
}

export interface OfficialForwardHistoryRow {
  id: number;
  official_record_id: number;
  version_number: number;
  shop_id: number;
  month_year: string;
  gov_source_ref: string;
  forwarded_by_name: string;
  forwarded_at: string;
  distribution_date: string;
  start_time: string;
  end_time: string;
  verification_status: 'Verified' | 'Demonstration';
  rice_kg: number;
  wheat_kg: number;
  jowar_kg: number;
  ragi_kg: number;
  sugar_kg: number;
  announcement: string;
  shop_code: string;
  shop_name: string;
  district_name: string;
  taluk_name: string;
  village_name: string;
  shop_forward_id: number | null;
  shop_forwarded_at: string | null;
  shop_forwarded_by: string | null;
  recipient_count: number;
}

export interface ReportRow {
  shop_id: number;
  shop_code: string;
  shop_name: string;
  district_id: number;
  district_name: string;
  taluk_id?: number | null;
  taluk_name?: string;
  village_id: number;
  village_name: string;
  allocated_rice_kg: number;
  distributed_rice_kg: number;
  allocated_wheat_kg: number;
  distributed_wheat_kg: number;
  allocated_jowar_kg: number;
  distributed_jowar_kg: number;
  allocated_ragi_kg: number;
  distributed_ragi_kg: number;
  allocated_sugar_kg: number;
  distributed_sugar_kg: number;
  total_beneficiaries: number;
  received_count: number;
  not_received_count: number;
  completed_tokens: number;
  pending_tokens: number;
  cancelled_tokens: number;
}

export interface ReportSummary {
  total_registered_customers: number;
  received_count: number;
  not_received_count: number;
  completed_tokens: number;
  pending_tokens: number;
  cancelled_tokens: number;
  distributed_rice_kg: number;
  distributed_wheat_kg: number;
  distributed_jowar_kg: number;
  distributed_ragi_kg: number;
  distributed_sugar_kg: number;
}

export interface DistrictReportRow {
  district_id: number;
  district_name: string;
  total_beneficiaries: number;
  received_count: number;
  not_received_count: number;
  completed_tokens: number;
  pending_tokens: number;
  cancelled_tokens: number;
  total_distributed_kg: number;
}

export interface BeneficiaryRow {
  id: number;
  user_id: number;
  ration_card_no: string;
  card_type: 'AAY' | 'BPL' | 'APL';
  family_members: number;
  district_id: number;
  taluk_id?: number | null;
  village_id: number;
  shop_id: number;
  monthly_rice_kg: number;
  monthly_wheat_kg: number;
  monthly_jowar_kg: number;
  monthly_ragi_kg: number;
  monthly_sugar_kg: number;
  status: 'active' | 'suspended';
  created_at?: string;
  user_registered_at?: string;
  full_name: string;
  email: string;
  phone: string;
  district_name: string;
  taluk_name?: string;
  village_name: string;
  shop_code: string;
  shop_name: string;
}

export interface CustomerDistributionRecord {
  id: number;
  month_year: string;
  rice_kg: number;
  wheat_kg: number;
  jowar_kg: number;
  ragi_kg: number;
  sugar_kg: number;
  status: string;
  remarks: string;
  distributed_at: string;
  shop_code: string;
  shop_name: string;
}

export interface CustomerTokenRecord {
  id: number;
  token_code: string;
  token_number: number;
  month_year: string;
  booking_date: string;
  status: string;
  estimated_wait_mins: number;
  cancelled_reason: string;
  booked_at: string;
  distribution_date: string;
  slot_label: string;
  start_time: string;
  end_time: string;
  shop_code: string;
  shop_name: string;
}

export interface CustomerDetailResponse {
  customer: BeneficiaryRow & {
    pincode?: string;
    shop_address?: string;
  };
  distributions: CustomerDistributionRecord[];
  tokens: CustomerTokenRecord[];
}

export interface ShopStockSummary {
  month_year: string;
  allocated_rice_kg: number;
  allocated_wheat_kg: number;
  allocated_jowar_kg: number;
  allocated_ragi_kg: number;
  allocated_sugar_kg: number;
  distributed_rice_kg: number;
  distributed_wheat_kg: number;
  distributed_jowar_kg: number;
  distributed_ragi_kg: number;
  distributed_sugar_kg: number;
  remaining_rice_kg: number;
  remaining_wheat_kg: number;
  remaining_jowar_kg: number;
  remaining_ragi_kg: number;
  remaining_sugar_kg: number;
  total_allocated_kg: number;
  total_distributed_kg: number;
  total_remaining_kg: number;
  updated_at: string | null;
}

export interface ShopDistributionRecord {
  id: number;
  month_year: string;
  beneficiary_id: number;
  ration_card_no: string;
  beneficiary_name: string;
  card_type: string;
  rice_kg: number;
  wheat_kg: number;
  jowar_kg: number;
  ragi_kg: number;
  sugar_kg: number;
  status: string;
  remarks: string;
  distributed_at: string;
}

export interface ShopScheduleItem {
  id: number;
  month_year: string;
  distribution_date: string;
  time_slot: string;
  start_time: string;
  end_time: string;
  announcement: string;
  status: string;
  notes: string;
}

export interface ShopDetailResponse {
  shop: Shop;
  stock: ShopStockSummary | null;
  distributions: ShopDistributionRecord[];
  schedules: ShopScheduleItem[];
}

export interface RegisteredShopOwner {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  shop_id: number | null;
  status: 'active' | 'inactive';
  created_at?: string;
  shop_code?: string | null;
  shop_name?: string | null;
  shop_address?: string | null;
  shop_status?: 'active' | 'inactive' | null;
  max_daily_tokens?: number | null;
  district_id?: number | null;
  district_name?: string | null;
  taluk_id?: number | null;
  taluk_name?: string | null;
  village_name?: string | null;
  pincode?: string | null;
  beneficiary_count?: number;
  distribution_count?: number;
  is_activated: number;
}

export interface ShopOwnerDetailResponse {
  owner: RegisteredShopOwner;
  shop: Shop | null;
  stock: ShopStockSummary | null;
  distributions: ShopDistributionRecord[];
  schedules: ShopScheduleItem[];
}


