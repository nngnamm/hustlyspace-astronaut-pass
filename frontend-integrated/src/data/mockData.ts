import {
  ALL_ROLES,
  type AstronautPass,
  type BadgeTone,
  type CrewMatch,
  type CrewScoreBreakdown,
  type ExecutionMode,
  type ExperienceLevel,
  type GoalType,
  type JoinCrewResponse,
  type JoinStatus,
  type LinkVerifyStatus,
  type MissionMatch,
  type MissionScoreBreakdown,
  type OnboardResponse,
  type OrganizerFleetRadarResponse,
  type PeerReviewItem,
  type PeerReviewRequest,
  type PeerReviewResponse,
  type RecalculateRequest,
  type ReviewHistoryResponse,
  type RoleDemandItem,
  type RoleType,
  type SampleCVOption,
  type ScarcityLevel,
  type TimeBand,
  type TrustBreakdown,
  type VerifiedLinkStatus,
} from '../types/api';

export type FlowId = 'landing' | 'onboarding' | 'pass' | 'match' | 'review' | 'organizer';

export const PRAISE_TAGS = [
  'Gánh team',
  'Đúng deadline',
  'Chủ động trao đổi',
  'Sáng tạo',
  'Code chắc tay',
  'Pitching cuốn',
] as const;

export const GOAL_LABELS: Record<GoalType, string> = {
  try_hard: 'Try-hard lấy giải',
  explore: 'Trải nghiệm học hỏi',
};

export const TIME_BAND_LABELS: Record<TimeBand, string> = {
  lt5: '< 5h/tuần',
  '5_10': '5–10h/tuần',
  gt10: '> 10h/tuần',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  Freshman_Explorer: 'Freshman Explorer',
  Intermediate_Builder: 'Intermediate Builder',
  Competition_Ready: 'Competition Ready',
  Industry_Intern: 'Industry Intern',
};

export const ROLE_META: Record<RoleType, { label: string; toneClass: string }> = {
  Dev: { label: 'Software / Tech (Dev)', toneClass: 'role-pill--dev' },
  Data: { label: 'Data & AI (Data)', toneClass: 'role-pill--data' },
  BA: { label: 'Business Analyst (BA)', toneClass: 'role-pill--ba' },
  Design: { label: 'Product Design (Design)', toneClass: 'role-pill--design' },
};

export const EXECUTION_MODE_META: Record<
  ExecutionMode,
  { label: string; badgeClass: string }
> = {
  live_ai: { label: 'Live AI · Text', badgeClass: 'badge--buddy' },
  live_ai_vision: { label: 'Live AI · Vision Scan', badgeClass: 'badge--cyan' },
  cached_sha256: { label: 'SHA-256 Cache · 0 tokens', badgeClass: 'badge--emerald' },
  cached_sample: { label: 'Cached Sample', badgeClass: 'badge--neutral' },
  rule_fallback: { label: 'Rule Fallback', badgeClass: 'badge--amber' },
};

export const SCARCITY_META: Record<ScarcityLevel, { label: string; badgeClass: string }> = {
  critical: { label: 'Rất thiếu (Critical)', badgeClass: 'badge--rose' },
  high: { label: 'Thiếu cao (High)', badgeClass: 'badge--amber' },
  balanced: { label: 'Cân bằng (Balanced)', badgeClass: 'badge--emerald' },
};

export function badgeClassForTone(tone: BadgeTone): string {
  switch (tone) {
    case 'emerald':
      return 'badge--emerald';
    case 'cyan':
      return 'badge--cyan';
    case 'amber':
      return 'badge--amber';
    case 'rose':
      return 'badge--rose';
  }
}

export function formatLinkVerificationChip(item: VerifiedLinkStatus): {
  label: string;
  chipClass: string;
  status: LinkVerifyStatus;
} {
  const shortUrl = item.url.replace(/^https?:\/\/(www\.)?/i, '').replace(/^edu:/i, '');
  const trimmed = shortUrl.length > 34 ? `${shortUrl.slice(0, 31)}…` : shortUrl;

  switch (item.status) {
    case 'verified_live':
      return {
        label: `${trimmed} · +${item.points_awarded}đ`,
        chipClass: 'verify-chip--emerald',
        status: item.status,
      };
    case 'broken_or_fake':
      return {
        label: `${trimmed} · ${item.http_status ?? 404} · +0đ`,
        chipClass: 'verify-chip--rose',
        status: item.status,
      };
    case 'bot_protected_format_valid':
      return {
        label: `LinkedIn · Hợp lệ (+${item.points_awarded}đ)`,
        chipClass: 'verify-chip--cyan',
        status: item.status,
      };
    case 'domain_matched_otp_pending':
      return {
        label: `.edu (${trimmed}) · Chờ OTP (+${item.points_awarded}đ)`,
        chipClass: 'verify-chip--cyan',
        status: item.status,
      };
    case 'unreachable_unverified':
      return {
        label: `${trimmed} · Tạm cộng +${item.points_awarded}đ`,
        chipClass: 'verify-chip--amber',
        status: item.status,
      };
    case 'skipped_test_mode':
    default:
      return {
        label: `${trimmed} · +${item.points_awarded}đ`,
        chipClass: 'verify-chip--neutral',
        status: item.status,
      };
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[parts.length - 2][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'HS';
}

export const FLOW_PICKER_ITEMS: {
  id: FlowId;
  num: string;
  title: string;
  tag: string;
  summary: string;
  metricLabel: string;
  metricValue: string;
  bullets: string[];
  cta: string;
}[] = [
  {
    id: 'onboarding',
    num: '01',
    title: '1-Click AI CV Onboarding',
    tag: 'Khởi tạo tức thì',
    summary:
      'Thay thế việc nhập tay hồ sơ dài dòng bằng 1 tệp CV PDF (hỗ trợ cả CV 2 cột Canva và bản ảnh scan) hoặc chọn ngay 1 trong 3 CV mẫu để bóc tách kỹ năng có trích dẫn.',
    metricLabel: 'Trích xuất chuẩn hóa',
    metricValue: '4 trục',
    bullets: [
      'Đọc chuẩn bố cục 2 cột tiếng Việt/Anh và tự động ẩn số điện thoại trước khi gửi AI',
      'Xác thực HTTP trực tiếp link GitHub/Portfolio để chặn link 404 giả mạo',
      'Khóa rõ mục tiêu (Try-hard / Explore) và quỹ thời gian thực tế mỗi tuần',
    ],
    cta: 'Bắt đầu Nạp CV',
  },
  {
    id: 'pass',
    num: '02',
    title: 'Astronaut Pass & Evidence Radar',
    tag: 'Zero-Hallucination',
    summary:
      'Nâng cấp Profile Strength của Hustlyspace thành Thẻ Phi hành gia có biểu đồ Radar 4 trục (Dev, Data, BA, Design), trích dẫn nguyên văn từ CV và điều chỉnh Radar 0 token AI.',
    metricLabel: 'Đổi bộ lọc trực tiếp',
    metricValue: '0 token',
    bullets: [
      'Biểu đồ SVG Radar 4 trục tương tác trực quan kèm điểm chi tiết theo từng Tier bằng chứng',
      'Hiển thị minh bạch chế độ chạy (Live AI, Vision Scan, SHA-256 Cache), token & độ trễ',
      'Ghi đè vai trò chính & quỹ thời gian trực tiếp không tốn thêm lệnh gọi LLM',
    ],
    cta: 'Xem Astronaut Pass',
  },
  {
    id: 'match',
    num: '03',
    title: 'Complementary Open-Seat Radar',
    tag: 'Team Pool Nâng cấp',
    summary:
      'Thay thế thẻ "1 open" mù mờ trên Team Pool bằng sơ đồ ghế trống cụ thể theo vai trò, điểm khớp bù trừ minh bạch và tín hiệu ưu tiên các Phi thuyền chỉ còn thiếu 1 ghế cuối.',
    metricLabel: 'Đội 40/35/25 · Thi 5 tiêu chí',
    metricValue: '2 WSM',
    bullets: [
      'Đội thi: 0.40 Bù trừ ghế + 0.35 Mục tiêu & Thời gian + 0.25 Uy tín · Cuộc thi: 0.35S + 0.25R + 0.20E + 0.10T + 0.10C',
      'Tự động đánh dấu SẮP CẤT CÁNH · GHẾ CUỐI và tác động mở khóa đội hoàn chỉnh',
      'Gửi tín hiệu Xin lên tàu theo từng phiên làm việc độc lập',
    ],
    cta: 'Mở Smart Match',
  },
  {
    id: 'review',
    num: '04',
    title: 'Bayesian Trust & Anti-Ghosting',
    tag: 'Đánh giá hai chiều',
    summary:
      'Làm mượt điểm uy tín theo mô hình Bayes (m=2.0) để tân binh có link xác thực không bị thiệt thòi, đồng thời tự động bật cảnh báo đỏ nếu phát sinh từ 2 lần bỏ cuộc.',
    metricLabel: 'Cảnh báo bỏ cuộc',
    metricValue: '≥ 2 lần',
    bullets: [
      'Đánh giá ẩn danh hai chiều theo 3 trọng số: Deadline 40% · Đóng góp 40% · Giao tiếp 20%',
      'Cập nhật điểm uy tín và tự động tính lại thứ hạng Phi thuyền ngay lập tức',
      'Kết hợp Trạm Điều Phối BTC giúp phát hiện vai trò khan hiếm toàn hạm đội',
    ],
    cta: 'Mở Đánh giá & Uy tín',
  },
];

/* ============================================================================
   NETWORK-ERROR-ONLY OFFLINE FALLBACK DATA (100% verbatim OpenAPI contracts)
   ============================================================================ */

const OFFLINE_PRIVACY_NOTE =
  'Điểm uy tín áp dụng làm mượt Bayes (trọng số tiên nghiệm m=2.0) để chống thiên lệch cold-start; chỉ hiển thị chỉ số tổng hợp & huy hiệu, tuyệt đối không công khai số điện thoại hoặc email cá nhân.';

export const FALLBACK_SAMPLES: SampleCVOption[] = [
  {
    sample_id: 'sample_minh_ba',
    label: 'Nguyễn Nhật Minh — Business Analyst (FTU)',
    role: 'BA',
    short_bio:
      'Top 4 Vietnam Business Case, thực tập Strategy FinTech, thành thạo Financial Modeling & SQL.',
  },
  {
    sample_id: 'sample_an_dev',
    label: 'Trần Quốc An — Full-Stack Developer (HUST)',
    role: 'Dev',
    short_bio:
      'Backend Intern FastAPI, Giải Nhì Hackathon SV 2025, mạnh React/TypeScript & Docker.',
  },
  {
    sample_id: 'sample_linh_data',
    label: 'Lê Khánh Linh — Data Scientist & AI Builder (UET)',
    role: 'Data',
    short_bio:
      'Top 3 FinTech Datathon, mạnh Machine Learning XGBoost, NLP/LLM & đóng gói API.',
  },
];

interface SeedMission {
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
}

interface SeedCrew {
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
}

const FALLBACK_MISSIONS: SeedMission[] = [
  {
    mission_id: 'mission_hustly_ai',
    name: 'HACK@HUSTLY AI Sprint',
    planet_theme: 'Nebula-Prime',
    category: 'AI / Tech & Business',
    deadline_label: 'Còn 12 ngày',
    prize_pool_label: '50.000.000 VNĐ',
    intensity: 'gt10',
    target_goal: 'try_hard',
    difficulty_level: 'Competition_Ready',
    required_roles: ['Dev', 'Data', 'BA'],
  },
  {
    mission_id: 'mission_vn_bizcase',
    name: 'Vietnam Business Case Challenge',
    planet_theme: 'Aurelia-V',
    category: 'Strategy & Business Case',
    deadline_label: 'Còn 18 ngày',
    prize_pool_label: '40.000.000 VNĐ',
    intensity: '5_10',
    target_goal: 'try_hard',
    difficulty_level: 'Competition_Ready',
    required_roles: ['BA', 'Design', 'Data'],
  },
  {
    mission_id: 'mission_fintech_data',
    name: 'FinTech & Data Datathon',
    planet_theme: 'Quasar-9',
    category: 'Data Science & FinTech',
    deadline_label: 'Còn 21 ngày',
    prize_pool_label: '60.000.000 VNĐ',
    intensity: 'gt10',
    target_goal: 'try_hard',
    difficulty_level: 'Industry_Intern',
    required_roles: ['Data', 'Dev', 'BA'],
  },
  {
    mission_id: 'mission_campus_ux',
    name: 'Campus UX/Product Design Jam',
    planet_theme: 'Lumina-3',
    category: 'Product & UI/UX Design',
    deadline_label: 'Còn 15 ngày',
    prize_pool_label: '25.000.000 VNĐ',
    intensity: '5_10',
    target_goal: 'explore',
    difficulty_level: 'Intermediate_Builder',
    required_roles: ['Design', 'Dev', 'BA'],
  },
  {
    mission_id: 'mission_greentech',
    name: 'GreenTech Startup Ideathon',
    planet_theme: 'Verdant-X',
    category: 'Sustainability & Startup',
    deadline_label: 'Còn 25 ngày',
    prize_pool_label: '20.000.000 VNĐ',
    intensity: 'lt5',
    target_goal: 'explore',
    difficulty_level: 'Freshman_Explorer',
    required_roles: ['BA', 'Design', 'Dev'],
  },
  {
    mission_id: 'mission_oss_cloud',
    name: 'Open Source & Cloud Builders',
    planet_theme: 'Hyperion-7',
    category: 'Cloud & Software Engineering',
    deadline_label: 'Còn 30 ngày',
    prize_pool_label: '30.000.000 VNĐ',
    intensity: '5_10',
    target_goal: 'explore',
    difficulty_level: 'Intermediate_Builder',
    required_roles: ['Dev', 'Data'],
  },
];

const FALLBACK_CREWS: SeedCrew[] = [
  {
    crew_id: 'crew_orion',
    ship_name: 'Phi thuyền Orion',
    mission_id: 'mission_hustly_ai',
    mission_name: 'HACK@HUSTLY AI Sprint',
    goal: 'try_hard',
    hours_per_week: '5_10',
    max_seats: 4,
    filled_roles: ['Dev', 'Dev', 'Design'],
    open_seats: ['BA'],
    avg_crew_trust: 4.8,
  },
  {
    crew_id: 'crew_nova7',
    ship_name: 'Tàu Nova-7',
    mission_id: 'mission_hustly_ai',
    mission_name: 'HACK@HUSTLY AI Sprint',
    goal: 'try_hard',
    hours_per_week: 'gt10',
    max_seats: 4,
    filled_roles: ['BA', 'Data', 'Design'],
    open_seats: ['Dev'],
    avg_crew_trust: 4.7,
  },
  {
    crew_id: 'crew_voyager_vn',
    ship_name: 'Tàu Voyager VN',
    mission_id: 'mission_vn_bizcase',
    mission_name: 'Vietnam Business Case Challenge',
    goal: 'try_hard',
    hours_per_week: '5_10',
    max_seats: 4,
    filled_roles: ['BA', 'Data', 'Dev'],
    open_seats: ['Design'],
    avg_crew_trust: 4.6,
  },
  {
    crew_id: 'crew_apollo_hn',
    ship_name: 'Phi thuyền Apollo-HN',
    mission_id: 'mission_vn_bizcase',
    mission_name: 'Vietnam Business Case Challenge',
    goal: 'try_hard',
    hours_per_week: 'gt10',
    max_seats: 4,
    filled_roles: ['Dev', 'Design'],
    open_seats: ['BA', 'Data'],
    avg_crew_trust: 4.5,
  },
  {
    crew_id: 'crew_quasar_alpha',
    ship_name: 'Tàu Quasar Alpha',
    mission_id: 'mission_fintech_data',
    mission_name: 'FinTech & Data Datathon',
    goal: 'try_hard',
    hours_per_week: 'gt10',
    max_seats: 4,
    filled_roles: ['Dev', 'BA', 'Design'],
    open_seats: ['Data'],
    avg_crew_trust: 4.9,
  },
  {
    crew_id: 'crew_saigon_pulse',
    ship_name: 'Tàu Saigon Pulse',
    mission_id: 'mission_fintech_data',
    mission_name: 'FinTech & Data Datathon',
    goal: 'try_hard',
    hours_per_week: '5_10',
    max_seats: 4,
    filled_roles: ['BA', 'BA'],
    open_seats: ['Dev', 'Data'],
    avg_crew_trust: 4.4,
  },
  {
    crew_id: 'crew_lumina_craft',
    ship_name: 'Phi thuyền Lumina Craft',
    mission_id: 'mission_campus_ux',
    mission_name: 'Campus UX/Product Design Jam',
    goal: 'explore',
    hours_per_week: '5_10',
    max_seats: 4,
    filled_roles: ['Dev', 'BA', 'Dev'],
    open_seats: ['Design'],
    avg_crew_trust: 4.5,
  },
  {
    crew_id: 'crew_pixel_orbit',
    ship_name: 'Tàu Pixel Orbit',
    mission_id: 'mission_campus_ux',
    mission_name: 'Campus UX/Product Design Jam',
    goal: 'explore',
    hours_per_week: 'lt5',
    max_seats: 4,
    filled_roles: ['Design', 'BA'],
    open_seats: ['Dev', 'Design'],
    avg_crew_trust: 4.2,
  },
  {
    crew_id: 'crew_verdant_spark',
    ship_name: 'Phi thuyền Verdant Spark',
    mission_id: 'mission_greentech',
    mission_name: 'GreenTech Startup Ideathon',
    goal: 'explore',
    hours_per_week: 'lt5',
    max_seats: 4,
    filled_roles: ['Dev', 'Design', 'Data'],
    open_seats: ['BA'],
    avg_crew_trust: 4.3,
  },
  {
    crew_id: 'crew_eco_comet',
    ship_name: 'Tàu Eco Comet',
    mission_id: 'mission_greentech',
    mission_name: 'GreenTech Startup Ideathon',
    goal: 'explore',
    hours_per_week: '5_10',
    max_seats: 4,
    filled_roles: ['BA', 'Design'],
    open_seats: ['Dev', 'BA'],
    avg_crew_trust: 4.1,
  },
  {
    crew_id: 'crew_hyperion_dev',
    ship_name: 'Tàu Hyperion Cloud',
    mission_id: 'mission_oss_cloud',
    mission_name: 'Open Source & Cloud Builders',
    goal: 'explore',
    hours_per_week: '5_10',
    max_seats: 4,
    filled_roles: ['Dev', 'Dev', 'BA'],
    open_seats: ['Data'],
    avg_crew_trust: 4.6,
  },
  {
    crew_id: 'crew_nebula_byte',
    ship_name: 'Phi thuyền Nebula Byte',
    mission_id: 'mission_oss_cloud',
    mission_name: 'Open Source & Cloud Builders',
    goal: 'try_hard',
    hours_per_week: 'gt10',
    max_seats: 4,
    filled_roles: ['Data', 'Design'],
    open_seats: ['Dev', 'Data'],
    avg_crew_trust: 4.7,
  },
];

const TIME_INDEX: Record<TimeBand, number> = { lt5: 0, '5_10': 1, gt10: 2 };
const TIME_DIST_SCORE: Record<number, number> = { 0: 1.0, 1: 0.6, 2: 0.15 };
const CREW_TIME_DIST_SCORE: Record<number, number> = { 0: 1.0, 1: 0.6, 2: 0.2 };
const LEVEL_INDEX: Record<ExperienceLevel, number> = {
  Freshman_Explorer: 0,
  Intermediate_Builder: 1,
  Competition_Ready: 2,
  Industry_Intern: 3,
};
const LEVEL_DIST_SCORE: Record<number, number> = { 0: 1.0, 1: 0.8, 2: 0.55, 3: 0.35 };

const offlineAstronauts = new Map<string, AstronautPass>();
const offlineJoins = new Map<
  string,
  Record<string, { status: JoinStatus; matched_role: RoleType | null }>
>();
const offlineReviews = new Map<string, PeerReviewItem[]>();

function buildFallbackPass(
  sampleId: string,
  goal: GoalType,
  hoursPerWeek: TimeBand,
  uploadedFileName?: string
): AstronautPass {
  const id = `offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (sampleId === 'sample_an_dev') {
    return {
      astronaut_id: id,
      display_name: uploadedFileName ? `${uploadedFileName.replace(/\.pdf$/i, '')} (Offline)` : 'Trần Quốc An',
      primary_role: 'Dev',
      secondary_roles: ['Data'],
      experience_level: 'Industry_Intern',
      summary_headline:
        'Kỹ sư Full-Stack sinh viên Bách Khoa với kinh nghiệm thực tập Backend FastAPI và triển khai sản phẩm Hackathon.',
      goal,
      hours_per_week: hoursPerWeek,
      radar_scores: { Dev: 10.0, Data: 6.0, BA: 1.5, Design: 1.5 },
      skills: [
        {
          skill_key: 'backend_api',
          display_name: 'Backend & API Engineering',
          axis: 'Dev',
          evidence_tier: 4,
          evidence_label: 'Internship/Award',
          radar_score: 9.5,
          evidence_quote: 'Backend Intern — xây dựng REST API FastAPI phục vụ 15k requests/ngày.',
        },
        {
          skill_key: 'frontend_web',
          display_name: 'Frontend Web Development',
          axis: 'Dev',
          evidence_tier: 3,
          evidence_label: 'Competition/Deployed',
          radar_score: 8.0,
          evidence_quote: 'Giải Nhì Hackathon SV 2025 — phát triển web app React/TypeScript real-time.',
        },
        {
          skill_key: 'devops_cloud',
          display_name: 'DevOps & Cloud Infrastructure',
          axis: 'Dev',
          evidence_tier: 3,
          evidence_label: 'Competition/Deployed',
          radar_score: 8.0,
          evidence_quote: 'Triển khai Docker, CI/CD GitHub Actions và Render cho sản phẩm chạy thật.',
        },
        {
          skill_key: 'nlp_llm',
          display_name: 'NLP & LLM Engineering',
          axis: 'Data',
          evidence_tier: 2,
          evidence_label: 'Academic/Personal Project',
          radar_score: 6.0,
          evidence_quote: 'Dự án cá nhân RAG chatbot tra cứu quy chế đào tạo bằng Gemini API.',
        },
      ],
      ambiguities: ['Đang chạy ở Chế độ Offline Mock do máy chủ API không phản hồi.'],
      trust: {
        base: 40,
        edu_email: 20,
        github_or_gitlab: 15,
        linkedin: 15,
        portfolio: 10,
        detected_links: [
          'https://github.com/quocan-dev',
          'https://linkedin.com/in/tranquocan-swe',
          'https://quocan.vercel.app',
        ],
        link_verifications: [
          {
            url: 'edu:hust.edu.vn',
            platform: 'edu_email',
            status: 'domain_matched_otp_pending',
            http_status: null,
            points_awarded: 20,
          },
          {
            url: 'https://github.com/quocan-dev',
            platform: 'github_gitlab',
            status: 'verified_live',
            http_status: 200,
            points_awarded: 15,
          },
          {
            url: 'https://linkedin.com/in/tranquocan-swe',
            platform: 'linkedin',
            status: 'bot_protected_format_valid',
            http_status: 999,
            points_awarded: 15,
          },
          {
            url: 'https://quocan.vercel.app',
            platform: 'portfolio',
            status: 'verified_live',
            http_status: 200,
            points_awarded: 10,
          },
        ],
        base_trust_score: 100,
        prior_rating: 4.6,
        effective_rating: 4.6,
        review_count: 0,
        dropout_incidents: 0,
        high_dropout_risk: false,
        badge_label: 'Verified Rookie',
        badge_tone: 'cyan',
      },
      telemetry: {
        execution_mode: 'cached_sample',
        model_name: 'offline-mock-fallback',
        prompt_tokens: 0,
        output_tokens: 0,
        total_tokens: 0,
        latency_ms: 8,
        cache_hit: true,
      },
    };
  }

  if (sampleId === 'sample_linh_data') {
    return {
      astronaut_id: id,
      display_name: 'Lê Khánh Linh',
      primary_role: 'Data',
      secondary_roles: ['Dev', 'BA'],
      experience_level: 'Competition_Ready',
      summary_headline:
        'Nhà khoa học dữ liệu sinh viên mạnh về Machine Learning, NLP/LLM và đóng gói mô hình thành API thực tế.',
      goal,
      hours_per_week: hoursPerWeek,
      radar_scores: { Dev: 6.0, Data: 8.5, BA: 3.5, Design: 1.5 },
      skills: [
        {
          skill_key: 'machine_learning',
          display_name: 'Machine Learning',
          axis: 'Data',
          evidence_tier: 3,
          evidence_label: 'Competition/Deployed',
          radar_score: 8.0,
          evidence_quote: 'Top 3 FinTech Datathon — mô hình XGBoost chấm điểm tín dụng AUC 0.89.',
        },
        {
          skill_key: 'nlp_llm',
          display_name: 'NLP & LLM Engineering',
          axis: 'Data',
          evidence_tier: 3,
          evidence_label: 'Competition/Deployed',
          radar_score: 8.0,
          evidence_quote: 'Xây dựng pipeline trích xuất CV tiếng Việt sử dụng structured LLM output.',
        },
        {
          skill_key: 'backend_api',
          display_name: 'Backend & API Engineering',
          axis: 'Dev',
          evidence_tier: 2,
          evidence_label: 'Academic/Personal Project',
          radar_score: 6.0,
          evidence_quote: 'Đóng gói model inference thành API FastAPI chạy Docker cho đồ án nhóm.',
        },
        {
          skill_key: 'market_research',
          display_name: 'Market & Competitor Research',
          axis: 'BA',
          evidence_tier: 1,
          evidence_label: 'Mentioned/Coursework',
          radar_score: 3.5,
          evidence_quote: 'Môn học Phân tích dữ liệu kinh doanh và nghiên cứu thị trường số.',
        },
      ],
      ambiguities: ['Đang chạy ở Chế độ Offline Mock do máy chủ API không phản hồi.'],
      trust: {
        base: 40,
        edu_email: 20,
        github_or_gitlab: 15,
        linkedin: 0,
        portfolio: 10,
        detected_links: ['https://github.com/khanhlinh-ml', 'https://kaggle.com/khanhlinhml'],
        link_verifications: [
          {
            url: 'edu:uet.vnu.edu.vn',
            platform: 'edu_email',
            status: 'domain_matched_otp_pending',
            http_status: null,
            points_awarded: 20,
          },
          {
            url: 'https://github.com/khanhlinh-ml',
            platform: 'github_gitlab',
            status: 'verified_live',
            http_status: 200,
            points_awarded: 15,
          },
          {
            url: 'https://kaggle.com/khanhlinhml',
            platform: 'portfolio',
            status: 'verified_live',
            http_status: 200,
            points_awarded: 10,
          },
        ],
        base_trust_score: 85,
        prior_rating: 4.25,
        effective_rating: 4.25,
        review_count: 0,
        dropout_incidents: 0,
        high_dropout_risk: false,
        badge_label: 'Verified Rookie',
        badge_tone: 'cyan',
      },
      telemetry: {
        execution_mode: 'cached_sample',
        model_name: 'offline-mock-fallback',
        prompt_tokens: 0,
        output_tokens: 0,
        total_tokens: 0,
        latency_ms: 9,
        cache_hit: true,
      },
    };
  }

  return {
    astronaut_id: id,
    display_name: uploadedFileName ? `${uploadedFileName.replace(/\.pdf$/i, '')} (Offline)` : 'Nguyễn Nhật Minh',
    primary_role: 'BA',
    secondary_roles: ['Data', 'Design'],
    experience_level: 'Competition_Ready',
    summary_headline:
      'Business Analyst thực chiến với kinh nghiệm thi Business Case, xây mô hình tài chính và phân tích dữ liệu SQL.',
    goal,
    hours_per_week: hoursPerWeek,
    radar_scores: { Dev: 1.5, Data: 6.0, BA: 10.0, Design: 6.0 },
    skills: [
      {
        skill_key: 'pitching_storytelling',
        display_name: 'Pitching & Business Storytelling',
        axis: 'BA',
        evidence_tier: 4,
        evidence_label: 'Internship/Award',
        radar_score: 9.5,
        evidence_quote: 'Thực tập sinh Strategy tại FinTech JSC — thuyết trình deck gọi vốn vòng Seed.',
      },
      {
        skill_key: 'business_analysis',
        display_name: 'Business Analysis',
        axis: 'BA',
        evidence_tier: 3,
        evidence_label: 'Competition/Deployed',
        radar_score: 8.0,
        evidence_quote: 'Top 4 Vietnam Business Case 2025 — đề xuất mô hình doanh thu SaaS B2B.',
      },
      {
        skill_key: 'financial_modeling',
        display_name: 'Financial Modeling',
        axis: 'BA',
        evidence_tier: 3,
        evidence_label: 'Competition/Deployed',
        radar_score: 8.0,
        evidence_quote: 'Xây dựng mô hình tài chính 3 năm DCF & unit economics cho startup EdTech.',
      },
      {
        skill_key: 'sql_bi',
        display_name: 'SQL & Business Intelligence',
        axis: 'Data',
        evidence_tier: 2,
        evidence_label: 'Academic/Personal Project',
        radar_score: 6.0,
        evidence_quote: 'Phân tích cohort người dùng bằng SQL & PowerBI cho đồ án môn học.',
      },
      {
        skill_key: 'prototyping_figma',
        display_name: 'Figma & Interactive Prototyping',
        axis: 'Design',
        evidence_tier: 2,
        evidence_label: 'Academic/Personal Project',
        radar_score: 6.0,
        evidence_quote: 'Thiết kế wireframe luồng onboarding trên Figma cho dự án CLB.',
      },
    ],
    ambiguities: ['Đang chạy ở Chế độ Offline Mock do máy chủ API không phản hồi.'],
    trust: {
      base: 40,
      edu_email: 20,
      github_or_gitlab: 0,
      linkedin: 15,
      portfolio: 10,
      detected_links: [
        'https://linkedin.com/in/nhatminh-ba',
        'https://notion.site/minh-case-portfolio',
      ],
      link_verifications: [
        {
          url: 'edu:ftu.edu.vn',
          platform: 'edu_email',
          status: 'domain_matched_otp_pending',
          http_status: null,
          points_awarded: 20,
        },
        {
          url: 'https://linkedin.com/in/nhatminh-ba',
          platform: 'linkedin',
          status: 'bot_protected_format_valid',
          http_status: 999,
          points_awarded: 15,
        },
        {
          url: 'https://notion.site/minh-case-portfolio',
          platform: 'portfolio',
          status: 'verified_live',
          http_status: 200,
          points_awarded: 10,
        },
      ],
      base_trust_score: 85,
      prior_rating: 4.25,
      effective_rating: 4.25,
      review_count: 0,
      dropout_incidents: 0,
      high_dropout_risk: false,
      badge_label: 'Verified Rookie',
      badge_tone: 'cyan',
    },
    telemetry: {
      execution_mode: 'cached_sample',
      model_name: 'offline-mock-fallback',
      prompt_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      latency_ms: 8,
      cache_hit: true,
    },
  };
}

function computeOfflineCrews(astronaut: AstronautPass): CrewMatch[] {
  const joins = offlineJoins.get(astronaut.astronaut_id) ?? {};
  const roleOpenCounts: Record<RoleType, number> = { Dev: 0, Data: 0, BA: 0, Design: 0 };
  for (const c of FALLBACK_CREWS) {
    for (const r of c.open_seats) roleOpenCounts[r] += 1;
  }
  const maxDemand = Math.max(...Object.values(roleOpenCounts));

  const scored = FALLBACK_CREWS.map((crew) => {
    let fillsOpenSeat = false;
    let matchedSeatRole: RoleType | null = null;

    if (crew.open_seats.includes(astronaut.primary_role)) {
      fillsOpenSeat = true;
      matchedSeatRole = astronaut.primary_role;
    } else {
      const eligible = crew.open_seats.filter(
        (r) => astronaut.secondary_roles.includes(r) || (astronaut.radar_scores[r] ?? 0) >= 6.0
      );
      if (eligible.length > 0) {
        eligible.sort(
          (a, b) =>
            (astronaut.radar_scores[b] ?? 0) - (astronaut.radar_scores[a] ?? 0) ||
            (astronaut.secondary_roles.includes(b) ? 1 : 0) -
              (astronaut.secondary_roles.includes(a) ? 1 : 0)
        );
        fillsOpenSeat = true;
        matchedSeatRole = eligible[0];
      }
    }

    const isLastSeat = crew.open_seats.length === 1 && fillsOpenSeat;

    // 1. Role Complement (0.40)
    let roleComp: number;
    if (fillsOpenSeat && matchedSeatRole) {
      const roleBase = matchedSeatRole === astronaut.primary_role ? 0.72 : 0.58;
      const skillFactor = Math.min(
        1.0,
        Math.max(0.0, (astronaut.radar_scores[matchedSeatRole] ?? 1.5) / 10)
      );
      roleComp = Math.min(1.0, roleBase + 0.28 * skillFactor);
      if (isLastSeat) {
        roleComp = Math.min(1.0, roleComp + 0.06);
      }
    } else {
      const bestOpen =
        crew.open_seats.length > 0
          ? Math.max(...crew.open_seats.map((r) => (astronaut.radar_scores[r] ?? 1.5) / 10))
          : 0.0;
      roleComp = Math.min(0.2, bestOpen * 0.2);
    }

    // 2. Goal & Time Alignment (0.35)
    const goalFit = astronaut.goal === crew.goal ? 1.0 : 0.25;
    const timeDist = Math.abs(TIME_INDEX[astronaut.hours_per_week] - TIME_INDEX[crew.hours_per_week]);
    const timeFit = CREW_TIME_DIST_SCORE[timeDist] ?? 0.2;
    const goalTime = 0.55 * goalFit + 0.45 * timeFit;

    // 3. Trust Score (0.25)
    const baseTrust = Math.max(0.0, Math.min(1.0, (astronaut.trust.effective_rating - 1.0) / 4.0));
    const isHighRisk = astronaut.trust.high_dropout_risk || astronaut.trust.dropout_incidents >= 2;
    const trustVal = isHighRisk ? Math.min(0.15, baseTrust * 0.25) : baseTrust;

    const breakdown: CrewScoreBreakdown = {
      role_complement: Number((roleComp * 100).toFixed(1)),
      goal_time_alignment: Number((goalTime * 100).toFixed(1)),
      trust_score: Number((trustVal * 100).toFixed(1)),
    };
    const weightedPct =
      0.4 * breakdown.role_complement +
      0.35 * breakdown.goal_time_alignment +
      0.25 * breakdown.trust_score;
    const matchPercent = Math.round(weightedPct);

    const filled = [...crew.filled_roles];
    const open = [...crew.open_seats];
    const joinRec = joins[crew.crew_id];
    const joinStatus: JoinStatus = joinRec?.status ?? 'open';
    if (joinStatus === 'joined' && joinRec?.matched_role) {
      const idx = open.indexOf(joinRec.matched_role);
      if (idx >= 0) {
        open.splice(idx, 1);
        filled.push(joinRec.matched_role);
      }
    }

    const roleDemand = matchedSeatRole ? roleOpenCounts[matchedSeatRole] : 0;
    const isScarce = roleDemand >= maxDemand - 1;
    let rippleNote = '';
    if (isLastSeat && matchedSeatRole) {
      rippleNote = isScarce
        ? `Gia nhập ngay mở khóa +1 phi thuyền đủ điều kiện cất cánh (${crew.ship_name}) • Vai trò ${matchedSeatRole} đang khan hiếm (${roleDemand} ghế trống toàn hạm đội).`
        : `Gia nhập ngay mở khóa +1 phi thuyền đủ điều kiện cất cánh (${crew.ship_name}).`;
    } else if (fillsOpenSeat && matchedSeatRole) {
      rippleNote = `Giữ ghế ${matchedSeatRole} giúp ${crew.ship_name} chỉ còn thiếu ${Math.max(1, crew.open_seats.length - 1)} ghế nữa để cất cánh.`;
    }

    const match: CrewMatch = {
      crew_id: crew.crew_id,
      ship_name: crew.ship_name,
      mission_id: crew.mission_id,
      mission_name: crew.mission_name,
      goal: crew.goal,
      hours_per_week: crew.hours_per_week,
      max_seats: crew.max_seats,
      filled_roles: filled,
      open_seats: open,
      avg_crew_trust: crew.avg_crew_trust,
      match_percent: matchPercent,
      score_breakdown: breakdown,
      fills_open_seat: fillsOpenSeat,
      matched_seat_role: matchedSeatRole,
      is_last_seat_to_launch: isLastSeat,
      join_status: joinStatus,
      explanation: isLastSeat
        ? `Lấp đúng ghế trống ${matchedSeatRole} cuối cùng giúp ${crew.ship_name} đủ ${crew.max_seats}/${crew.max_seats} sẵn sàng cất cánh • Uy tín phi hành đoàn ${crew.avg_crew_trust.toFixed(1)}★.`
        : fillsOpenSeat
          ? `Khớp vai trò ${matchedSeatRole} mà ${crew.ship_name} đang tuyển • Uy tín phi hành đoàn ${crew.avg_crew_trust.toFixed(1)}★.`
          : `${crew.ship_name} hiện chưa mở ghế cho vai trò ${astronaut.primary_role} • Uy tín ${crew.avg_crew_trust.toFixed(1)}★.`,
      ripple_impact_note: rippleNote,
      is_synthetic: true,
    };
    return { match, weightedPct };
  });

  scored.sort(
    (a, b) =>
      b.match.match_percent - a.match.match_percent ||
      b.weightedPct - a.weightedPct ||
      Number(b.match.is_last_seat_to_launch) - Number(a.match.is_last_seat_to_launch) ||
      b.match.avg_crew_trust - a.match.avg_crew_trust ||
      a.match.crew_id.localeCompare(b.match.crew_id)
  );
  return scored.map((s) => s.match);
}

const CATEGORY_DOMAIN_RULES: ReadonlyArray<{
  tokens: ReadonlySet<string>;
  axes: readonly RoleType[];
  skills: ReadonlySet<string>;
}> = [
  {
    tokens: new Set(['ai', 'data', 'ml', 'datathon', 'analytics', 'nlp', 'llm', 'science']),
    axes: ['Data'],
    skills: new Set([
      'machine_learning',
      'nlp_llm',
      'deep_learning_cv',
      'data_analytics',
      'data_engineering',
      'sql_bi',
    ]),
  },
  {
    tokens: new Set([
      'business',
      'case',
      'strategy',
      'fintech',
      'startup',
      'ideathon',
      'sustainability',
      'finance',
    ]),
    axes: ['BA'],
    skills: new Set([
      'business_analysis',
      'financial_modeling',
      'market_research',
      'product_strategy',
      'pitching_storytelling',
      'project_management',
    ]),
  },
  {
    tokens: new Set(['design', 'ux', 'ui', 'product', 'creative', 'branding']),
    axes: ['Design'],
    skills: new Set([
      'ui_ux_design',
      'prototyping_figma',
      'user_research',
      'graphic_branding',
      'motion_video',
      'product_strategy',
    ]),
  },
  {
    tokens: new Set([
      'software',
      'cloud',
      'tech',
      'hackathon',
      'engineering',
      'opensource',
      'web',
      'mobile',
      'dev',
    ]),
    axes: ['Dev'],
    skills: new Set([
      'backend_api',
      'frontend_web',
      'devops_cloud',
      'system_architecture',
      'mobile_app',
      'embedded_iot',
    ]),
  },
];

function computeOfflineCategoryMatchFromText(
  astronaut: AstronautPass,
  categoryText: string,
  fallbackRoles: RoleType[]
): number {
  const tokens = new Set(categoryText.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const domainAxes: RoleType[] = [];
  const domainSkills = new Set<string>();

  for (const rule of CATEGORY_DOMAIN_RULES) {
    let matched = false;
    for (const tok of tokens) {
      if (rule.tokens.has(tok)) {
        matched = true;
        break;
      }
    }
    if (matched) {
      for (const axis of rule.axes) {
        if (!domainAxes.includes(axis)) domainAxes.push(axis);
      }
      for (const sk of rule.skills) domainSkills.add(sk);
    }
  }

  const activeAxes: RoleType[] =
    domainAxes.length > 0
      ? domainAxes
      : fallbackRoles.length > 0
        ? [...fallbackRoles]
        : [astronaut.primary_role];

  const bestDomainRadar =
    Math.max(...activeAxes.map((ax) => astronaut.radar_scores[ax] ?? 1.5)) / 10;

  let axisBonus = 0.2;
  if (activeAxes.includes(astronaut.primary_role)) {
    axisBonus = 1.0;
  } else if (astronaut.secondary_roles.some((r) => activeAxes.includes(r))) {
    axisBonus = 0.7;
  }
  const axisBase = 0.65 * bestDomainRadar + 0.35 * axisBonus;

  let categoryScore = axisBase;
  if (astronaut.skills.length > 0 && domainSkills.size > 0) {
    const matchedCount = astronaut.skills.filter((sk) => domainSkills.has(sk.skill_key)).length;
    const skillOverlap = Math.min(1.0, matchedCount / Math.min(astronaut.skills.length, 3));
    categoryScore = 0.7 * axisBase + 0.3 * skillOverlap;
  }
  return Math.min(1.0, Math.max(0.0, categoryScore));
}

function computeOfflineCategoryMatch(astronaut: AstronautPass, mission: SeedMission): number {
  return computeOfflineCategoryMatchFromText(astronaut, mission.category, mission.required_roles);
}

function computeOfflineMissions(astronaut: AstronautPass): MissionMatch[] {
  const scored = FALLBACK_MISSIONS.map((m) => {
    // 1. S — Skill Match (0.35)
    let bestRole: RoleType = astronaut.primary_role;
    let skillScore: number;
    if (m.required_roles.length > 0) {
      bestRole = m.required_roles.reduce((best, r) =>
        (astronaut.radar_scores[r] ?? 1.5) > (astronaut.radar_scores[best] ?? 1.5) ? r : best
      );
      const norms = m.required_roles.map((r) =>
        Math.min(1.0, Math.max(0.0, (astronaut.radar_scores[r] ?? 1.5) / 10))
      );
      skillScore = norms.reduce((a, b) => a + b, 0) / norms.length;
    } else {
      skillScore = Math.min(1.0, Math.max(0.0, (astronaut.radar_scores[bestRole] ?? 1.5) / 10));
    }

    // 2. R — Requirement Match (0.25)
    let roleReqFit = 0.35;
    if (m.required_roles.length === 0 || m.required_roles.includes(astronaut.primary_role)) {
      roleReqFit = 1.0;
    } else if (astronaut.secondary_roles.some((r) => m.required_roles.includes(r))) {
      roleReqFit = 0.75;
    }
    const goalFit = astronaut.goal === m.target_goal ? 1.0 : 0.25;
    const requirementScore = 0.6 * roleReqFit + 0.4 * goalFit;

    // 3. E — Experience Match (0.20)
    const levelDist = Math.abs(LEVEL_INDEX[astronaut.experience_level] - LEVEL_INDEX[m.difficulty_level]);
    const experienceScore = LEVEL_DIST_SCORE[levelDist] ?? 0.35;

    // 4. T — Timeline Match (0.10)
    const timeDist = Math.abs(TIME_INDEX[astronaut.hours_per_week] - TIME_INDEX[m.intensity]);
    const timelineScore = TIME_DIST_SCORE[timeDist] ?? 0.15;

    // 5. C — Category Match (0.10)
    const categoryScore = computeOfflineCategoryMatch(astronaut, m);

    const breakdown: MissionScoreBreakdown = {
      skill_match: Number((skillScore * 100).toFixed(1)),
      requirement_match: Number((requirementScore * 100).toFixed(1)),
      experience_match: Number((experienceScore * 100).toFixed(1)),
      timeline_match: Number((timelineScore * 100).toFixed(1)),
      category_match: Number((categoryScore * 100).toFixed(1)),
    };
    const weightedPct =
      0.35 * breakdown.skill_match +
      0.25 * breakdown.requirement_match +
      0.2 * breakdown.experience_match +
      0.1 * breakdown.timeline_match +
      0.1 * breakdown.category_match;
    const matchPercent = Math.round(weightedPct);

    const criteria: Array<[string, number, number]> = [
      ['Kỹ năng', breakdown.skill_match, 0.35],
      ['Yêu cầu vai trò & mục tiêu', breakdown.requirement_match, 0.25],
      ['Kinh nghiệm', breakdown.experience_match, 0.2],
      ['Thời gian', breakdown.timeline_match, 0.1],
      ['Lĩnh vực', breakdown.category_match, 0.1],
    ];
    const topTwo = [...criteria].sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, 2);
    const highlights = topTwo.map(([label, score]) => `${label} (${Math.round(score)}%)`).join(' & ');

    const match: MissionMatch = {
      ...m,
      match_percent: matchPercent,
      score_breakdown: breakdown,
      explanation: `Nổi bật ở ${highlights} • Phát huy thế mạnh ${bestRole} (${(astronaut.radar_scores[bestRole] ?? 1.5).toFixed(1)}/10) cho sân chơi ${m.name}.`,
      is_synthetic: true,
    };
    return { match, weightedPct };
  });

  scored.sort(
    (a, b) =>
      b.match.match_percent - a.match.match_percent ||
      b.weightedPct - a.weightedPct ||
      a.match.mission_id.localeCompare(b.match.mission_id)
  );
  return scored.map((s) => s.match);
}

export function offlineOnboard(params: {
  file?: File | null;
  sample_id?: string | null;
  goal: GoalType;
  hours_per_week: TimeBand;
}): OnboardResponse {
  const pass = buildFallbackPass(
    params.sample_id || 'sample_minh_ba',
    params.goal,
    params.hours_per_week,
    params.file?.name
  );
  offlineAstronauts.set(pass.astronaut_id, pass);
  return {
    astronaut_pass: pass,
    top_missions: computeOfflineMissions(pass).slice(0, 3),
    top_crews: computeOfflineCrews(pass).slice(0, 3),
    all_crews_count: FALLBACK_CREWS.length,
    all_missions_count: FALLBACK_MISSIONS.length,
  };
}

export function offlineRecalculate(payload: RecalculateRequest): OnboardResponse {
  const existing = offlineAstronauts.get(payload.astronaut_id);
  const basePass = existing ?? buildFallbackPass('sample_minh_ba', payload.goal, payload.hours_per_week);
  const updated: AstronautPass = {
    ...basePass,
    goal: payload.goal,
    hours_per_week: payload.hours_per_week,
    primary_role: payload.primary_role ?? basePass.primary_role,
    radar_scores: {
      ...basePass.radar_scores,
      ...(payload.radar_scores ?? {}),
    },
    telemetry: {
      ...basePass.telemetry,
      prompt_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      latency_ms: 3,
      cache_hit: true,
    },
  };
  offlineAstronauts.set(updated.astronaut_id, updated);
  return {
    astronaut_pass: updated,
    top_missions: computeOfflineMissions(updated).slice(0, 3),
    top_crews: computeOfflineCrews(updated).slice(0, 3),
    all_crews_count: FALLBACK_CREWS.length,
    all_missions_count: FALLBACK_MISSIONS.length,
  };
}

export function offlineJoinCrew(crewId: string, astronautId: string): JoinCrewResponse {
  const astronaut = offlineAstronauts.get(astronautId);
  if (!astronaut) {
    throw new Error('Không tìm thấy phiên phi hành gia offline.');
  }
  const allCrews = computeOfflineCrews(astronaut);
  const target = allCrews.find((c) => c.crew_id === crewId) ?? allCrews[0];
  const joins = offlineJoins.get(astronautId) ?? {};
  const status: JoinStatus = target.fills_open_seat ? 'joined' : 'requested';
  joins[crewId] = { status, matched_role: target.matched_seat_role };
  offlineJoins.set(astronautId, joins);
  const refreshed = computeOfflineCrews(astronaut).find((c) => c.crew_id === crewId) ?? target;
  return {
    crew: refreshed,
    message:
      status === 'joined'
        ? `Đã xác nhận giữ ghế ${target.matched_seat_role} trên ${target.ship_name} (Offline Mock).`
        : `Đã gửi yêu cầu gia nhập tới đội trưởng ${target.ship_name} (Offline Mock).`,
  };
}

export function offlineSubmitPeerReview(payload: PeerReviewRequest): PeerReviewResponse {
  const astronaut = offlineAstronauts.get(payload.astronaut_id);
  if (!astronaut) {
    throw new Error('Không tìm thấy phiên phi hành gia offline.');
  }
  const weighted = Number(
    (
      0.4 * payload.deadline_score +
      0.4 * payload.contribution_score +
      0.2 * payload.communication_score
    ).toFixed(2)
  );
  const item: PeerReviewItem = {
    review_id: `rev-${Date.now()}`,
    astronaut_id: payload.astronaut_id,
    reviewer_name: payload.reviewer_name || 'Đồng đội Phi hành đoàn',
    mission_name: payload.mission_name || 'HACK@HUSTLY AI Sprint',
    deadline_score: payload.deadline_score,
    contribution_score: payload.contribution_score,
    communication_score: payload.communication_score,
    weighted_score: weighted,
    dropped_out: Boolean(payload.dropped_out),
    comment: payload.comment || '',
    created_at: new Date().toISOString(),
  };

  const history = [item, ...(offlineReviews.get(payload.astronaut_id) ?? [])];
  offlineReviews.set(payload.astronaut_id, history);

  const sumR = history.reduce(
    (acc, r) => acc + (0.4 * r.deadline_score + 0.4 * r.contribution_score + 0.2 * r.communication_score),
    0
  );
  const eff = Number(
    Math.min(5, Math.max(1, (2.0 * astronaut.trust.prior_rating + sumR) / (2.0 + history.length))).toFixed(2)
  );
  const dropouts = history.filter((r) => r.dropped_out).length;

  let badgeLabel = `${eff.toFixed(1)}★ Needs Alignment`;
  let badgeTone: BadgeTone = 'amber';
  if (dropouts >= 2) {
    badgeLabel = 'High Dropout Risk';
    badgeTone = 'rose';
  } else if (eff >= 4.5) {
    badgeLabel = `${eff.toFixed(1)}★ Reliable Crew`;
    badgeTone = 'emerald';
  } else if (eff >= 3.8) {
    badgeLabel = `${eff.toFixed(1)}★ Solid Teammate`;
    badgeTone = 'cyan';
  }

  const updatedTrust: TrustBreakdown = {
    ...astronaut.trust,
    effective_rating: eff,
    review_count: history.length,
    dropout_incidents: dropouts,
    high_dropout_risk: dropouts >= 2,
    badge_label: badgeLabel,
    badge_tone: badgeTone,
  };
  const updatedPass: AstronautPass = { ...astronaut, trust: updatedTrust };
  offlineAstronauts.set(updatedPass.astronaut_id, updatedPass);

  return {
    review: item,
    updated_trust: updatedTrust,
    updated_top_crews: computeOfflineCrews(updatedPass).slice(0, 3),
    review_history: history,
    privacy_policy_note: OFFLINE_PRIVACY_NOTE,
  };
}

export function offlineGetReviews(astronautId: string): ReviewHistoryResponse {
  const astronaut = offlineAstronauts.get(astronautId);
  if (!astronaut) {
    throw new Error('Không tìm thấy phiên phi hành gia offline.');
  }
  return {
    astronaut_id: astronautId,
    trust: astronaut.trust,
    review_history: offlineReviews.get(astronautId) ?? [],
    privacy_policy_note: OFFLINE_PRIVACY_NOTE,
  };
}

export function offlineGetOrganizerFleetRadar(): OrganizerFleetRadarResponse {
  const onboardedCounts: Record<RoleType, number> = { Dev: 0, Data: 0, BA: 0, Design: 0 };
  for (const a of offlineAstronauts.values()) {
    onboardedCounts[a.primary_role] += 1;
  }
  const openCounts: Record<RoleType, number> = { Dev: 0, Data: 0, BA: 0, Design: 0 };
  for (const c of FALLBACK_CREWS) {
    for (const r of c.open_seats) openCounts[r] += 1;
  }
  const launchReady = FALLBACK_CREWS.filter((c) => c.open_seats.length === 1)
    .map((c) => ({
      crew_id: c.crew_id,
      ship_name: c.ship_name,
      mission_name: c.mission_name,
      missing_role: c.open_seats[0],
      avg_crew_trust: c.avg_crew_trust,
    }))
    .sort((a, b) => b.avg_crew_trust - a.avg_crew_trust);

  const roleDemand: RoleDemandItem[] = ALL_ROLES.map((role) => {
    const netGap = openCounts[role] - onboardedCounts[role];
    const scarcity: ScarcityLevel = netGap >= 4 ? 'critical' : netGap >= 2 ? 'high' : 'balanced';
    return {
      role,
      open_seats_count: openCounts[role],
      onboarded_astronauts_count: onboardedCounts[role],
      net_gap: netGap,
      scarcity_level: scarcity,
    };
  });

  const bottleneck = [...roleDemand].sort(
    (a, b) => b.net_gap - a.net_gap || b.open_seats_count - a.open_seats_count
  )[0];
  const unlockable = launchReady.filter((s) => s.missing_role === bottleneck.role).length;

  return {
    total_missions: FALLBACK_MISSIONS.length,
    total_ships: FALLBACK_CREWS.length,
    launch_ready_ships_count: launchReady.length,
    total_open_seats: Object.values(openCounts).reduce((a, b) => a + b, 0),
    role_demand: roleDemand,
    bottleneck_role: bottleneck.role,
    launch_ready_ships: launchReady,
    recommended_organizer_action: `Ưu tiên tuyển thêm ứng viên ${bottleneck.role} (thiếu ròng ${bottleneck.net_gap} vị trí / ${bottleneck.open_seats_count} ghế trống) — mở khóa ngay ${unlockable} phi thuyền đang chờ ghế cuối để cất cánh.`,
    is_synthetic: true,
  };
}
