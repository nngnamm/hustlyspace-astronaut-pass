/**
 * Strict TypeScript API contracts matching /openapi.json (OpenAPI 3.1.0) 100% verbatim.
 */

export type RoleType = 'Dev' | 'Data' | 'BA' | 'Design';
export type GoalType = 'try_hard' | 'explore';
export type TimeBand = 'lt5' | '5_10' | 'gt10';
export type ExperienceLevel =
  | 'Freshman_Explorer'
  | 'Intermediate_Builder'
  | 'Competition_Ready'
  | 'Industry_Intern';
export type ExecutionMode =
  | 'live_ai'
  | 'live_ai_vision'
  | 'cached_sha256'
  | 'cached_sample'
  | 'rule_fallback';
export type BadgeTone = 'emerald' | 'cyan' | 'amber' | 'rose';
export type JoinStatus = 'open' | 'requested' | 'joined';
export type EvidenceLabel =
  | 'Mentioned/Coursework'
  | 'Academic/Personal Project'
  | 'Competition/Deployed'
  | 'Internship/Award';
export type LinkPlatform =
  | 'github_gitlab'
  | 'linkedin'
  | 'portfolio'
  | 'edu_email'
  | 'other';
export type LinkVerifyStatus =
  | 'verified_live'
  | 'broken_or_fake'
  | 'bot_protected_format_valid'
  | 'domain_matched_otp_pending'
  | 'unreachable_unverified'
  | 'skipped_test_mode';
export type ScarcityLevel = 'critical' | 'high' | 'balanced';

export const ALL_ROLES: readonly RoleType[] = ['Dev', 'Data', 'BA', 'Design'] as const;

export interface RootResponse {
  service: string;
  docs: string;
  health: string;
}

export interface HealthResponse {
  status: 'ok';
  ai_configured: boolean;
  gemini_model: string;
  db_status: 'ok' | 'error';
}

export interface SampleCVOption {
  sample_id: string;
  label: string;
  role: RoleType;
  short_bio: string;
}

export interface SkillEvidence {
  skill_key: string;
  display_name: string;
  axis: RoleType;
  evidence_tier: number;
  evidence_label: EvidenceLabel;
  radar_score: number;
  evidence_quote: string;
}

export interface VerifiedLinkStatus {
  url: string;
  platform: LinkPlatform;
  status: LinkVerifyStatus;
  http_status: number | null;
  points_awarded: number;
}

export interface TrustBreakdown {
  base: number;
  edu_email: number;
  github_or_gitlab: number;
  linkedin: number;
  portfolio: number;
  detected_links: string[];
  link_verifications: VerifiedLinkStatus[];
  base_trust_score: number;
  prior_rating: number;
  effective_rating: number;
  review_count: number;
  dropout_incidents: number;
  high_dropout_risk: boolean;
  badge_label: string;
  badge_tone: BadgeTone;
}

export interface UsageTelemetry {
  execution_mode: ExecutionMode;
  model_name: string;
  prompt_tokens: number;
  output_tokens: number;
  total_tokens: number;
  latency_ms: number;
  cache_hit: boolean;
}

export interface AstronautPass {
  astronaut_id: string;
  display_name: string;
  primary_role: RoleType;
  secondary_roles: RoleType[];
  experience_level: ExperienceLevel;
  summary_headline: string;
  goal: GoalType;
  hours_per_week: TimeBand;
  radar_scores: Record<RoleType, number>;
  skills: SkillEvidence[];
  ambiguities: string[];
  trust: TrustBreakdown;
  telemetry: UsageTelemetry;
}

export interface CrewScoreBreakdown {
  role_complement: number;
  goal_time_alignment: number;
  trust_score: number;
}

export interface MissionScoreBreakdown {
  skill_match: number;
  requirement_match: number;
  experience_match: number;
  timeline_match: number;
  category_match: number;
}

export interface MissionMatch {
  mission_id: string;
  name: string;
  planet_theme: string;
  category: string;
  deadline_label: string;
  prize_pool_label: string;
  intensity: TimeBand;
  target_goal: GoalType;
  difficulty_level: ExperienceLevel;
  required_roles: RoleType[];
  match_percent: number;
  score_breakdown: MissionScoreBreakdown;
  explanation: string;
  is_synthetic: boolean;
}

export interface CrewMatch {
  crew_id: string;
  ship_name: string;
  mission_id: string;
  mission_name: string;
  goal: GoalType;
  hours_per_week: TimeBand;
  max_seats: number;
  filled_roles: RoleType[];
  open_seats: RoleType[];
  avg_crew_trust: number;
  match_percent: number;
  score_breakdown: CrewScoreBreakdown;
  fills_open_seat: boolean;
  matched_seat_role: RoleType | null;
  is_last_seat_to_launch: boolean;
  join_status: JoinStatus;
  explanation: string;
  ripple_impact_note: string;
  is_synthetic: boolean;
}

export interface OnboardResponse {
  astronaut_pass: AstronautPass;
  top_missions: MissionMatch[];
  top_crews: CrewMatch[];
  all_crews_count: number;
  all_missions_count: number;
}

export interface RecalculateRequest {
  astronaut_id: string;
  goal: GoalType;
  hours_per_week: TimeBand;
  primary_role?: RoleType | null;
  radar_scores?: Partial<Record<RoleType, number>> | null;
}

export interface JoinCrewRequest {
  astronaut_id: string;
  note?: string;
}

export interface JoinCrewResponse {
  crew: CrewMatch;
  message: string;
}

export interface PeerReviewRequest {
  astronaut_id: string;
  reviewer_name?: string;
  mission_name?: string;
  deadline_score: number;
  contribution_score: number;
  communication_score: number;
  dropped_out?: boolean;
  comment?: string;
}

export interface PeerReviewItem {
  review_id: string;
  astronaut_id: string;
  reviewer_name: string;
  mission_name: string;
  deadline_score: number;
  contribution_score: number;
  communication_score: number;
  weighted_score: number;
  dropped_out: boolean;
  comment: string;
  created_at: string;
}

export interface PeerReviewResponse {
  review: PeerReviewItem;
  updated_trust: TrustBreakdown;
  updated_top_crews: CrewMatch[];
  review_history: PeerReviewItem[];
  privacy_policy_note: string;
}

export interface ReviewHistoryResponse {
  astronaut_id: string;
  trust: TrustBreakdown;
  review_history: PeerReviewItem[];
  privacy_policy_note: string;
}

export interface RoleDemandItem {
  role: RoleType;
  open_seats_count: number;
  onboarded_astronauts_count: number;
  net_gap: number;
  scarcity_level: ScarcityLevel;
}

export interface LaunchReadyShipItem {
  crew_id: string;
  ship_name: string;
  mission_name: string;
  missing_role: RoleType;
  avg_crew_trust: number;
}

export interface OrganizerFleetRadarResponse {
  total_missions: number;
  total_ships: number;
  launch_ready_ships_count: number;
  total_open_seats: number;
  role_demand: RoleDemandItem[];
  bottleneck_role: RoleType;
  launch_ready_ships: LaunchReadyShipItem[];
  recommended_organizer_action: string;
  is_synthetic: boolean;
}

export interface ValidationErrorItem {
  loc: Array<string | number>;
  msg: string;
  type: string;
}

export interface StructuredApiErrorBody {
  error_code?: string;
  message?: string;
  detail?: string | ValidationErrorItem[];
}
