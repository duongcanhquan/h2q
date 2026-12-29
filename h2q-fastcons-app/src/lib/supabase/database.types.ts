export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<T extends Record<string, unknown>> = {
  Row: T;
  Insert: Partial<T>;
  Update: Partial<T>;
  Relationships: [];
};

export type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url?: string | null;
  app_role: string;
  can_quote: boolean;
  duties?: string[];
  created_at: string;
};

export type ProjectRecord = {
  id: string;
  code: string;
  name: string;
  status: string;
  company: string | null;
  customer: string | null;
  customer_id?: string | null;
  lead_id?: string | null;
  gate?: string;
  validated_on?: string | null;
  requirement?: string;
  proposal?: string;
  caution?: string;
  expected_start_date: string | null;
  expected_end_date: string | null;
  geofence: Json | null;
  contract_role: string;
  summary_note: string;
  site_address: string;
  created_at: string;
};

export type TaskRecord = {
  id: string;
  project_id: string;
  code: string;
  subject: string;
  parent_id: string | null;
  is_group: boolean;
  status: string;
  planned_start: string | null;
  planned_end: string | null;
  actual_start: string | null;
  actual_end: string | null;
  delay_reason: string | null;
  recovery_note: string | null;
};

export type BoqRecord = {
  id: string;
  project_id: string;
  task_id: string | null;
  code: string;
  description: string;
  unit: string | null;
  planned_qty: number;
  rate: number;
  boq_id: string | null;
  work_package_id: string | null;
  finding_id?: string | null;
};

export type AppSettingsRow = {
  id: number;
  enable_measurement_book: number;
  enable_site_diary: number;
  enable_client_ra_billing: number;
  enable_offline_sync: number;
  dashboard_progress_source: string;
  ui_profile: string;
  allow_mobile_revise_rejected: number;
  boq_over_limit_policy: string;
  auto_request_approval_default: number;
  gps_required: number;
  geofence_enforcement: string;
  min_photos_on_submit: number;
  min_photos_on_approve: number;
  sync_retry_max: number;
  pending_ttl_hours: number;
  telegram_enabled: number;
  approval_chain_length: number;
};

export type MeasurementRecord = {
  id: string;
  slip_code: string;
  project_id: string;
  task_id: string | null;
  boq_item_id: string | null;
  created_by: string;
  measurement_date: string;
  quantity: number;
  entry_kind: string;
  description: string | null;
  remarks: string | null;
  uom: string | null;
  rate: number | null;
  billed_amount: number | null;
  work_order: string | null;
  image_urls: string[];
  gps_lat: number | null;
  gps_lng: number | null;
  gps_accuracy: number | null;
  geofence_outside: boolean;
  over_limit: boolean;
  approval_status: string;
  approval_level: number;
  certified: boolean;
  reject_reason: string | null;
  client_request_id: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  work_order_id: string | null;
};

export type DiaryRecord = {
  id: string;
  project_id: string;
  created_by: string;
  diary_date: string;
  weather: string | null;
  site_condition: string | null;
  safety_status: string | null;
  work_note: string | null;
  task_id: string | null;
  quantity: number | null;
  labour_count: number | null;
  equipment_note: string | null;
  incident_note: string | null;
  remedy_note: string | null;
  instruction_note: string | null;
  image_urls: string[];
  gps_lat: number | null;
  gps_lng: number | null;
  gps_accuracy: number | null;
  geofence_outside: boolean;
  client_request_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectProgressRow = {
  project_id: string;
  project_name: string | null;
  pending_count: number;
  synced_count: number;
  failed_count: number;
  last_quantity: number | null;
  last_task_id: string | null;
  last_measurement_book: string | null;
  updated_at: string;
};

export type MembershipRow = {
  project_id: string;
  user_id: string;
  member_role: string;
};

export type BoqHeaderRow = {
  id: string;
  project_id: string;
  code: string;
  title: string;
  revision: number;
  status: string;
  note: string | null;
  created_at: string;
};

export type WorkPackageRow = {
  id: string;
  project_id: string;
  code: string;
  name: string;
  budget: number;
  created_at: string;
};

export type SubcontractorRow = {
  id: string;
  name: string;
  tax_code: string | null;
  phone: string | null;
  note?: string | null;
  created_at: string;
};

export type WorkOrderRow = {
  id: string;
  project_id: string;
  subcontractor_id: string;
  code: string;
  title: string;
  retention_percent: number;
  status: string;
  created_at: string;
};

export type WorkOrderLineRow = {
  id: string;
  work_order_id: string;
  boq_item_id: string | null;
  description: string;
  unit: string | null;
  qty: number;
  rate: number;
};

export type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  tax_code: string | null;
  address: string | null;
  note: string | null;
  site_lat?: number | null;
  site_lng?: number | null;
  clock_radius_m?: number | null;
  map_url?: string | null;
  created_at: string;
};

export type ProjectHeadRow = {
  id: string;
  project_id: string;
  sort_no: number;
  title: string;
  detail: string;
  requirement: string;
  proposal: string;
  caution: string;
  created_at: string;
};

export type SupplierRow = {
  id: string;
  name: string;
  tax_code: string | null;
  phone: string | null;
  trade: string | null;
  note?: string | null;
  address?: string | null;
  area?: string | null;
  map_url?: string | null;
  created_at: string;
};

export type CatalogGroupRow = {
  id: string;
  kind: "vat_lieu" | "may_moc";
  name: string;
  sort_no: number;
};

export type SupplierCustomerRow = {
  supplier_id: string;
  customer_id: string;
};

export type CatalogItemRow = {
  id: string;
  supplier_id: string;
  group_id: string;
  name: string;
  unit: string | null;
  deal: "ban" | "thue";
  rent_unit: string | null;
  created_at: string;
};

export type CatalogQuoteRow = {
  id: string;
  item_id: string;
  price: number;
  note: string;
  photo_1: string | null;
  photo_2: string | null;
  quoted_on: string;
  created_by: string | null;
  created_at: string;
};

export type MaterialPriceRow = {
  id: string;
  supplier_id: string | null;
  name: string;
  unit: string | null;
  price: number;
  effective_on: string;
  created_at: string;
};

export type MaterialUseRow = {
  id: string;
  project_id: string;
  material_price_id: string;
  task_id: string | null;
  planned_qty: number;
  used_qty: number;
  created_at: string;
};

export type QuotationRow = {
  id: string;
  project_id: string;
  supplier_id: string | null;
  code: string;
  title: string;
  amount: number;
  status: string;
  score: number | null;
  review: string | null;
  created_at: string;
};

export type CrewRow = {
  id: string;
  name: string;
  leader: string | null;
  phone: string | null;
  created_at: string;
};

export type CrewJobRow = {
  id: string;
  project_id: string;
  crew_id: string;
  work_package_id: string | null;
  task_id: string | null;
  title: string;
  cost: number;
  status: string;
  created_at: string;
};

export type EquipmentRow = {
  id: string;
  project_id: string | null;
  code: string;
  name: string;
  kind: string | null;
  status: string;
  created_at: string;
};

export type ProjectStaffRow = {
  project_id: string;
  worker_id: string;
  role: string;
};

export type PayTermsRow = {
  worker_id: string;
  pay_kind: string;
  base_pay: number;
  standard_days: number;
  ot_weekday: number;
  ot_weekend: number;
  id_no: string | null;
  started_on: string | null;
  dossier_note: string | null;
  born_on?: string | null;
  address?: string | null;
  emergency_name?: string | null;
  emergency_phone?: string | null;
  khoi?: string | null;
  contract_type?: string | null;
  probation_end?: string | null;
  p1_base?: number | null;
  p2_meal?: number | null;
  p2_field_daily?: number | null;
  p2_phone?: number | null;
  p2_responsibility?: number | null;
  p3_target?: number | null;
  probation_salary?: number | null;
  daily_rate?: number | null;
  use_camp?: boolean | null;
  bhxh_enabled?: boolean | null;
  dependents?: number | null;
  has_ck08?: boolean | null;
  ot_policy?: string | null;
  ot_base?: string | null;
};

export type WorkerSafetyRow = {
  id: string;
  worker_id: string;
  title: string;
  issued_on: string | null;
  expires_on: string | null;
  note: string | null;
  kind?: string | null;
  paper_no?: string | null;
  file_url?: string | null;
  created_at: string;
};

export type MachinePaperRow = {
  id: string;
  equipment_id: string;
  kind: string;
  title: string;
  paper_no: string | null;
  issued_on: string | null;
  expires_on: string | null;
  file_url: string | null;
  note: string | null;
  created_at: string;
};

export type ProjectPaperRow = {
  id: string;
  project_id: string;
  kind: string;
  title: string;
  paper_no: string | null;
  issued_on: string | null;
  expires_on: string | null;
  file_url: string | null;
  note: string | null;
  created_at: string;
};

export type GatePersonRow = {
  project_id: string;
  worker_id: string;
  added_on: string;
};

export type GateMachineRow = {
  project_id: string;
  equipment_id: string;
  added_on: string;
};

export type DayVehicleRow = {
  id: string;
  project_id: string;
  equipment_id: string;
  work_date: string;
};

export type PayAdjustmentRow = {
  id: string;
  worker_id: string;
  period: string;
  bonus: number;
  deduction: number;
  note: string | null;
};

export type PayPostRow = {
  period: string;
  journal_code: string;
  amount: number;
  posted_at: string;
};

export type WorkerRow = {
  id: string;
  crew_id: string | null;
  profile_id: string | null;
  full_name: string;
  role_title: string | null;
  kind?: string;
  phone: string | null;
  photo_url: string | null;
  note?: string | null;
  created_at: string;
};

export type DocumentRow = {
  id: string;
  project_id: string | null;
  task_id: string | null;
  worker_id: string | null;
  material_price_id: string | null;
  equipment_id: string | null;
  crew_job_id: string | null;
  created_by: string | null;
  kind: string;
  title: string;
  file_url: string;
  storage_key: string;
  note: string | null;
  taken_on: string | null;
  created_at: string;
};

export type StockLocationRow = {
  id: string;
  code: string;
  name: string;
  kind: string;
  note: string | null;
  created_at: string;
};

export type StockItemRow = {
  id: string;
  code: string;
  name: string;
  kind: string;
  unit: string;
  material_price_id: string | null;
  created_at: string;
};

export type StockMoveRow = {
  id: string;
  code: string;
  kind: string;
  location_id: string;
  to_location_id: string | null;
  supplier_id: string | null;
  project_id: string | null;
  task_id: string | null;
  receiver_worker_id: string | null;
  receiver_name: string | null;
  move_date: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
  status: string;
};

export type StockMoveLineRow = {
  id: string;
  move_id: string;
  item_id: string;
  qty: number;
  unit_cost: number;
};

export type AttendanceRow = {
  id: string;
  project_id: string;
  task_id: string | null;
  crew_id: string | null;
  worker_id: string;
  work_date: string;
  status: string;
  note: string | null;
  start_time: string | null;
  end_time: string | null;
  checked_by: string | null;
  checked_at: string | null;
  created_by: string | null;
  created_at: string;
  review_status?: string | null;
  source?: string | null;
  shift_kind?: string | null;
  admin_edit?: boolean | null;
};

export type StaffPunchRow = {
  id: string;
  worker_id: string;
  project_id: string;
  customer_id?: string | null;
  work_date: string;
  kind: string;
  punched_at: string;
  clock_hm: string;
  review_status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_by: string | null;
  note?: string | null;
};

export type StaffPunchGpsRow = {
  punch_id: string;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  meters: number | null;
  flag: string;
  label: string;
};

export type StaffGpsFailRow = {
  id: string;
  worker_id: string;
  project_id: string | null;
  work_date: string;
  kind: string;
  clock_hm: string;
  reason: string;
  device: string;
  created_at: string;
};

export type AttendanceCloseRow = {
  period: string;
  closed_by: string | null;
  closed_at: string;
};

export type AuditLogRow = {
  id: string;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  summary: string;
  created_at: string;
};

export type AcceptanceActRow = {
  id: string;
  measurement_id: string;
  project_id: string;
  requested_at: string;
  decided_at: string;
  result: string;
  conclusion: string;
  repair_request: string | null;
  next_work_allowed: boolean;
  signer_contractor: string;
  signer_supervisor: string;
  signer_subcontractor: string | null;
  place_text: string;
  within_24h: boolean;
  created_at: string;
};

export type PaymentCertificateRow = {
  id: string;
  code: string;
  project_id: string;
  period_from: string;
  period_to: string;
  status: string;
  party: string;
  work_order_id: string | null;
  retention_percent: number;
  gross: number;
  retention_amount: number;
  net: number;
  advance_recovery: number;
  return_reason: string | null;
  created_at: string;
};

export type PaymentLineRow = {
  id: string;
  certificate_id: string;
  measurement_id: string | null;
  scope_change_id: string | null;
  source: string;
  description: string;
  qty: number;
  rate: number;
  amount: number;
};

export type CashBookRow = {
  id: string;
  project_id: string | null;
  name: string;
  opening_balance: number;
  opening_on: string;
  created_at: string;
};

export type CashEntryRow = {
  id: string;
  book_id: string;
  kind: string;
  code: string;
  book_date: string;
  voucher_date: string;
  description: string;
  amount: number;
  counterparty: string;
  transfer_group: string | null;
  created_by: string | null;
  created_at: string;
};

export type LetterRow = {
  id: string;
  direction: string;
  book_year: number;
  seq: number;
  symbol: string;
  arrived_on: string | null;
  issued_on: string | null;
  document_on: string | null;
  sender: string | null;
  recipient: string | null;
  signer: string | null;
  summary: string;
  copy_count: number | null;
  sent_on: string | null;
  note: string | null;
  file_url: string | null;
  status: string;
  due_on: string | null;
  assignee: string | null;
  reply_to: string | null;
  project_id: string | null;
  created_by: string | null;
  created_at: string;
};

export type SurveyRow = {
  id: string;
  code: string;
  title: string;
  client_name: string;
  address: string;
  status: string;
  approach_note: string;
  decision: string;
  decision_note: string;
  project_id: string | null;
  opened_by: string | null;
  created_at: string;
};

export type SurveyAreaRow = {
  id: string;
  survey_id: string;
  sort_no: number;
  name: string;
  created_at: string;
};

export type SurveyFindingRow = {
  id: string;
  survey_id: string;
  area_id: string | null;
  sort_no: number;
  title: string;
  detail: string;
  method_note: string;
  created_at: string;
};

export type SurveyPhotoRow = {
  id: string;
  survey_id: string;
  finding_id: string | null;
  file_url: string;
  note: string;
  created_by: string | null;
  created_at: string;
};

export type CustomerQuoteRow = {
  id: string;
  survey_id: string;
  note: string;
  created_at: string;
};

export type ClientQuoteRow = {
  id: string;
  project_id: string;
  code: string;
  title: string;
  quote_date: string | null;
  cover: Json;
  indirect: Json;
  lines: Json;
  created_at: string;
};

export type CustomerQuoteLineRow = {
  id: string;
  quote_id: string;
  sort_no: number;
  code: string;
  description: string;
  unit: string;
  qty: number;
  rate: number;
  amount: number;
  finding_id: string | null;
};

export type ScopeChangeRow = {
  id: string;
  project_id: string;
  code: string;
  title: string;
  reason: string | null;
  decision_note: string | null;
  amount: number;
  status: string;
  created_at: string;
};

export type GlAccountRow = { code: string; name: string; normal: string };
export type GlJournalRow = {
  id: string;
  seq: number;
  code: string;
  voucher_date: string;
  description: string;
  source_no: string | null;
  image_url: string | null;
  created_by: string | null;
  created_at: string;
};
export type GlLineRow = {
  id: string;
  journal_id: string;
  account_code: string;
  partner: string;
  project_code: string;
  debit: number;
  credit: number;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow>;
      projects: Table<ProjectRecord>;
      customers: Table<CustomerRow>;
      project_heads: Table<ProjectHeadRow>;
      project_members: Table<MembershipRow>;
      tasks: Table<TaskRecord>;
      boq_items: Table<BoqRecord>;
      app_settings: Table<AppSettingsRow>;
      measurements: Table<MeasurementRecord>;
      diaries: Table<DiaryRecord>;
      project_progress: Table<ProjectProgressRow>;
      boq_headers: Table<BoqHeaderRow>;
      work_packages: Table<WorkPackageRow>;
      subcontractors: Table<SubcontractorRow>;
      work_orders: Table<WorkOrderRow>;
      work_order_lines: Table<WorkOrderLineRow>;
      scope_changes: Table<ScopeChangeRow>;
      acceptance_acts: Table<AcceptanceActRow>;
      payment_certificates: Table<PaymentCertificateRow>;
      payment_lines: Table<PaymentLineRow>;
      cash_books: Table<CashBookRow>;
      contract_advances: Table<{ id: string; project_id: string; amount: number; received_on: string; note: string | null; created_at: string }>;
      cash_entries: Table<CashEntryRow>;
      gl_accounts: Table<GlAccountRow>;
      gl_journals: Table<GlJournalRow>;
      gl_lines: Table<GlLineRow>;
      letters: Table<LetterRow>;
      surveys: Table<SurveyRow>;
      survey_assignees: Table<{ survey_id: string; user_id: string }>;
      survey_areas: Table<SurveyAreaRow>;
      survey_findings: Table<SurveyFindingRow>;
      survey_photos: Table<SurveyPhotoRow>;
      customer_quotes: Table<CustomerQuoteRow>;
      client_quotes: Table<ClientQuoteRow>;
      customer_quote_lines: Table<CustomerQuoteLineRow>;
      suppliers: Table<SupplierRow>;
      catalog_groups: Table<CatalogGroupRow>;
      supplier_customers: Table<SupplierCustomerRow>;
      catalog_items: Table<CatalogItemRow>;
      catalog_quotes: Table<CatalogQuoteRow>;
      material_prices: Table<MaterialPriceRow>;
      material_uses: Table<MaterialUseRow>;
      quotations: Table<QuotationRow>;
      audit_log: Table<AuditLogRow>;
      crews: Table<CrewRow>;
      crew_jobs: Table<CrewJobRow>;
      equipment: Table<EquipmentRow>;
      workers: Table<WorkerRow>;
      pay_terms: Table<PayTermsRow>;
      worker_safety: Table<WorkerSafetyRow>;
      machine_papers: Table<MachinePaperRow>;
      project_papers: Table<ProjectPaperRow>;
      gate_people: Table<GatePersonRow>;
      gate_machines: Table<GateMachineRow>;
      day_vehicles: Table<DayVehicleRow>;
      pay_adjustments: Table<PayAdjustmentRow>;
      pay_posts: Table<PayPostRow>;
      project_staff: Table<ProjectStaffRow>;
      documents: Table<DocumentRow>;
      attendance: Table<AttendanceRow>;
      staff_punches: Table<StaffPunchRow>;
      staff_punch_gps: Table<StaffPunchGpsRow>;
      staff_gps_fails: Table<StaffGpsFailRow>;
      attendance_closes: Table<AttendanceCloseRow>;
      pay_setup: Table<{
        id: string;
        standard_days: number;
        hours_per_day: number;
        morning_end: string;
        full_leave: string;
        late_absent: string;
        min_stay: number;
        ot_policy: string;
        ot_base: string;
        meal_cap: number;
        field_on_extra: boolean;
        bhxh_worker: number;
        bhxh_company: number;
        bhxh_floor: number;
        self_deduct: number;
        dependent_deduct: number;
        probation_days: number;
        office_saturday_half: boolean;
        payload: Record<string, unknown>;
        updated_at: string;
      }>;
      pay_holidays: Table<{ holiday_on: string; title: string }>;
      staff_claims: Table<{
        id: string;
        worker_id: string;
        work_date: string;
        kind: string;
        project_id: string | null;
        note: string;
        time_from: string | null;
        time_to: string | null;
        hours: number;
        status: string;
        review_note: string | null;
        reviewed_by: string | null;
        reviewed_at: string | null;
        photo_1: string | null;
        photo_2: string | null;
      }>;
      comp_rest: Table<{ id: string; worker_id: string; rest_date: string; sunday_date: string }>;
      leave_requests: Table<{
        id: string;
        worker_id: string;
        date_from: string;
        date_to: string;
        part: string;
        reason: string;
        note: string;
        sunday_date: string | null;
        status: string;
        review_note: string | null;
        created_by: string | null;
        reviewed_by: string | null;
        reviewed_at: string | null;
        created_at: string;
      }>;
      pay_runs: Table<{ period: string; step: number; locked: boolean; locked_by: string | null; locked_at: string | null; unlock_note: string | null }>;
      pay_month_inputs: Table<{
        worker_id: string;
        period: string;
        paid_leave_days: number;
        field_days: number | null;
        kpi_k: number;
        bonus: number;
        advance: number;
        deduction: number;
        note: string | null;
      }>;
      pay_term_history: Table<PayTermsRow & { effective_on: string }>;
      stock_locations: Table<StockLocationRow>;
      stock_items: Table<StockItemRow>;
      stock_moves: Table<StockMoveRow>;
      stock_move_lines: Table<StockMoveLineRow>;
    };
    Views: Record<string, never>;
    Functions: {
      save_my_profile: {
        Args: { p_name: string; p_avatar: string | null };
        Returns: undefined;
      };
      decide_measurement: {
        Args: { p_id: string; p_action: string; p_reason?: string | null };
        Returns: Json;
      };
      post_stock_move: {
        Args: { p_body: Json };
        Returns: string;
      };
      confirm_stock_move: {
        Args: { p_id: string };
        Returns: string;
      };
      post_cash_entry: {
        Args: { p_body: Json };
        Returns: Json;
      };
      set_cash_opening: {
        Args: { p_body: Json };
        Returns: Json;
      };
      register_letter: {
        Args: { p_body: Json };
        Returns: Json;
      };
      post_cash_transfer: {
        Args: { p_body: Json };
        Returns: Json;
      };
      post_gl_journal: {
        Args: { p_body: Json };
        Returns: Json;
      };
      set_letter_progress: {
        Args: { p_body: Json };
        Returns: Json;
      };
      void_stock_move: {
        Args: { p_id: string };
        Returns: string;
      };
      save_stock_return: {
        Args: { p_body: Json };
        Returns: string;
      };
      list_survey_staff: { Args: Record<string, never>; Returns: Json };
      survey_roster: { Args: { p_id: string }; Returns: Json };
      open_survey: { Args: { p_body: Json }; Returns: Json };
      attach_survey_project: { Args: { p_survey: string; p_project: string }; Returns: undefined };
      assign_survey: { Args: { p_body: Json }; Returns: Json };
      save_survey_note: { Args: { p_body: Json }; Returns: Json };
      submit_survey: { Args: { p_id: string }; Returns: Json };
      forward_survey: { Args: { p_id: string }; Returns: Json };
      decline_survey: { Args: { p_id: string }; Returns: Json };
      save_customer_quote: { Args: { p_body: Json }; Returns: Json };
      deploy_survey: { Args: { p_body: Json }; Returns: Json };
      reject_customer_quote: { Args: { p_body: Json }; Returns: Json };
      copy_quote_to_boq: { Args: { p_survey: string }; Returns: number };
      set_project_summary: { Args: { p_code: string; p_note: string }; Returns: undefined };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
