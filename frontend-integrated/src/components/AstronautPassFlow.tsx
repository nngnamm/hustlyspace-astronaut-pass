import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Mail,
  Radar,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import {
  badgeClassForTone,
  EXECUTION_MODE_META,
  EXPERIENCE_LABELS,
  type FlowId,
  formatLinkVerificationChip,
  getInitials,
  GOAL_LABELS,
  ROLE_META,
  TIME_BAND_LABELS,
} from '../data/mockData';
import {
  ALL_ROLES,
  type AstronautPass,
  type GoalType,
  type LinkPlatform,
  type RoleType,
  type TimeBand,
} from '../types/api';

interface AstronautPassFlowProps {
  astronaut: AstronautPass | null;
  isRecalculating: boolean;
  onRecalculate: (changes: {
    goal: GoalType;
    hours_per_week: TimeBand;
    primary_role: RoleType;
  }) => Promise<void>;
  onNavigate: (flow: FlowId) => void;
}

const MAX_VISIBLE_SKILLS = 5;

const PLATFORM_SHORT_LABELS: Record<LinkPlatform, string> = {
  github_gitlab: 'GitHub',
  linkedin: 'LinkedIn',
  portfolio: 'Portfolio',
  edu_email: '.edu',
  other: 'Link',
};

function InteractiveFourAxisRadar({ scores }: { scores: Record<RoleType, number> }) {
  const [hoveredAxis, setHoveredAxis] = useState<RoleType | null>(null);
  const cx = 170;
  const cy = 152;
  const maxR = 96;
  const rings = [0.25, 0.5, 0.75, 1];

  const pointAt = (index: number, ratio: number) => {
    const angle = (Math.PI * 2 * index) / ALL_ROLES.length - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const polygonPoints = (ratios: number[]) =>
    ratios
      .map((ratio, i) => {
        const p = pointAt(i, ratio);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  const scoreRatios = ALL_ROLES.map((role) =>
    Math.max(0.1, Math.min(1, (scores[role] ?? 1.5) / 10))
  );
  const activeAxis: RoleType =
    hoveredAxis ??
    ALL_ROLES.reduce((best, r) => ((scores[r] ?? 0) > (scores[best] ?? 0) ? r : best), 'Dev');

  return (
    <div className="radar-stage">
      <svg
        className="radar-svg"
        viewBox="0 0 340 304"
        role="img"
        aria-label="Biểu đồ Radar 4 trục Dev, Data, BA, Design"
      >
        <defs>
          <linearGradient id="hustlyRadarFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F39C9C" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#818CF8" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id="hustlyRadarStroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F39C9C" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
        </defs>

        {rings.map((ring) => (
          <polygon
            key={ring}
            points={polygonPoints([ring, ring, ring, ring])}
            fill="none"
            stroke="#282A33"
            strokeWidth="1"
          />
        ))}

        {ALL_ROLES.map((role, idx) => {
          const edge = pointAt(idx, 1);
          return (
            <line
              key={role}
              x1={cx}
              y1={cy}
              x2={edge.x}
              y2={edge.y}
              stroke="#2C2F3A"
              strokeWidth="1"
            />
          );
        })}

        <polygon
          points={polygonPoints(scoreRatios)}
          fill="url(#hustlyRadarFill)"
          stroke="url(#hustlyRadarStroke)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {ALL_ROLES.map((role, idx) => {
          const score = scores[role] ?? 1.5;
          const valPt = pointAt(idx, score / 10);
          const lblPt = pointAt(idx, 1.25);
          const isHot = hoveredAxis === role;
          const anchor =
            Math.abs(lblPt.x - cx) < 12 ? 'middle' : lblPt.x > cx ? 'start' : 'end';

          return (
            <g
              key={role}
              style={{ cursor: 'pointer' }}
              tabIndex={0}
              role="button"
              aria-label={`Trục ${role}: ${score.toFixed(1)} trên 10`}
              onMouseEnter={() => setHoveredAxis(role)}
              onMouseLeave={() => setHoveredAxis(null)}
              onFocus={() => setHoveredAxis(role)}
              onBlur={() => setHoveredAxis(null)}
            >
              <circle
                cx={valPt.x}
                cy={valPt.y}
                r={isHot ? 14 : 10}
                fill={isHot ? 'rgba(243, 156, 156, 0.2)' : 'transparent'}
              />
              <circle
                cx={valPt.x}
                cy={valPt.y}
                r={isHot ? 5.5 : 4.3}
                fill="#0E0F12"
                stroke={isHot ? '#FFFFFF' : '#F39C9C'}
                strokeWidth="2.2"
              />
              <text
                x={lblPt.x}
                y={lblPt.y - 3}
                textAnchor={anchor}
                fill={isHot ? '#FFFFFF' : '#E5E7EB'}
                fontSize="12.5"
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, Inter, sans-serif"
              >
                {role}
              </text>
              <text
                x={lblPt.x}
                y={lblPt.y + 13}
                textAnchor={anchor}
                fill={isHot ? '#F39C9C' : '#94A3B8'}
                fontSize="11.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {score.toFixed(1)}/10
              </text>
            </g>
          );
        })}
      </svg>

      <div className="radar-tooltip">
        {ROLE_META[activeAxis].label}:{' '}
        <span className="text-coral mono">{(scores[activeAxis] ?? 1.5).toFixed(1)}/10</span>
      </div>
    </div>
  );
}

export function AstronautPassFlow({
  astronaut,
  isRecalculating,
  onRecalculate,
  onNavigate,
}: AstronautPassFlowProps) {
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [showQuotes, setShowQuotes] = useState(false);
  const [showTelemetry, setShowTelemetry] = useState(false);

  if (!astronaut) {
    return (
      <section className="flow-workspace">
        <div className="container">
          <div className="surface-card empty-state">
            <span className="badge badge--buddy">
              <Sparkles size={12} aria-hidden="true" />
              Astronaut Pass
            </span>
            <h1 className="heading-section">Chưa có Astronaut Pass</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Tải CV PDF hoặc chọn CV mẫu để xem Radar 4 trục.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => onNavigate('onboarding')}
            >
              Nạp CV ngay
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    );
  }

  const execMeta = EXECUTION_MODE_META[astronaut.telemetry.execution_mode];
  const trustBadgeClass = badgeClassForTone(astronaut.trust.badge_tone);
  const visibleSkills = showAllSkills
    ? astronaut.skills
    : astronaut.skills.slice(0, MAX_VISIBLE_SKILLS);
  const hiddenSkillCount = Math.max(0, astronaut.skills.length - MAX_VISIBLE_SKILLS);

  const handleRecalc = (
    patch: Partial<{ goal: GoalType; hours_per_week: TimeBand; primary_role: RoleType }>
  ) => {
    if (isRecalculating) return;
    const nextGoal = patch.goal ?? astronaut.goal;
    const nextHours = patch.hours_per_week ?? astronaut.hours_per_week;
    const nextRole = patch.primary_role ?? astronaut.primary_role;
    if (
      nextGoal === astronaut.goal &&
      nextHours === astronaut.hours_per_week &&
      nextRole === astronaut.primary_role
    ) {
      return;
    }
    void onRecalculate({
      goal: nextGoal,
      hours_per_week: nextHours,
      primary_role: nextRole,
    });
  };

  return (
    <div>
      <section className="page-opener">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: '8px' }}>
            <span className="eyebrow__dot" />
            Astronaut Pass
          </span>
          <div className="page-opener__grid">
            <h1 className="display-page">{astronaut.display_name}</h1>
            <div className="tag-row">
              <span className={`role-pill ${ROLE_META[astronaut.primary_role].toneClass}`}>
                {astronaut.primary_role}
              </span>
              <span className="badge badge--neutral">
                <Award size={11} aria-hidden="true" />
                {EXPERIENCE_LABELS[astronaut.experience_level]}
              </span>
              <span className={`badge ${trustBadgeClass}`}>
                {astronaut.trust.badge_tone === 'rose' ? (
                  <ShieldAlert size={12} aria-hidden="true" />
                ) : (
                  <Shield size={12} aria-hidden="true" />
                )}
                {astronaut.trust.badge_label}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          <div className="pass-grid">
            {/* Left Column: Identity, Trust, Verified Icon Pills, Quick Adjust */}
            <aside className="pass-card" aria-label="Thông tin Astronaut Pass">
              <div className="pass-card__banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div className="avatar avatar--coral avatar--lg" aria-hidden="true">
                    {getInitials(astronaut.display_name)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="tabular"
                      style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}
                    >
                      <span
                        style={{
                          fontSize: '26px',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        {astronaut.trust.effective_rating.toFixed(1)}
                        <Star size={18} fill="var(--amber)" color="var(--amber)" aria-hidden="true" />
                      </span>
                      <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        {astronaut.trust.review_count} đánh giá
                      </span>
                    </div>

                    {astronaut.secondary_roles.length > 0 && (
                      <div className="tag-row" style={{ marginTop: '6px' }}>
                        {astronaut.secondary_roles.map((r) => (
                          <span key={r} className={`role-pill ${ROLE_META[r].toneClass}`}>
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {astronaut.summary_headline}
                </p>

                {/* Verified Links as Compact Icon Pills with Tooltips */}
                {astronaut.trust.link_verifications.length > 0 && (
                  <div className="verify-chips" aria-label="Liên kết đã xác thực">
                    {astronaut.trust.link_verifications.map((item, idx) => {
                      const chip = formatLinkVerificationChip(item);
                      return (
                        <span
                          key={`${item.url}-${idx}`}
                          className={`link-icon-pill ${chip.chipClass}`}
                          title={chip.label}
                        >
                          {chip.status === 'verified_live' && <CheckCircle2 size={12} />}
                          {chip.status === 'broken_or_fake' && <AlertTriangle size={12} />}
                          {chip.status === 'bot_protected_format_valid' && <Shield size={12} />}
                          {chip.status === 'domain_matched_otp_pending' && <Mail size={12} />}
                          {(chip.status === 'unreachable_unverified' ||
                            chip.status === 'skipped_test_mode') && <ExternalLink size={12} />}
                          <span>{PLATFORM_SHORT_LABELS[item.platform]}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pass-card__body">
                {/* Clean Inline Quick Filters */}
                <div className="inline-controls">
                  <div className="card-top-row" style={{ alignItems: 'center' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                      }}
                    >
                      <SlidersHorizontal size={13} className="text-coral" aria-hidden="true" />
                      Điều chỉnh nhanh
                    </span>
                    {isRecalculating && (
                      <span className="mono" style={{ fontSize: '11px', color: 'var(--coral)' }}>
                        Đang cập nhật…
                      </span>
                    )}
                  </div>

                  <div className="field">
                    <span className="field__label">Mục tiêu</span>
                    <div className="pill-group">
                      {(['try_hard', 'explore'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          className="chip"
                          disabled={isRecalculating}
                          aria-pressed={astronaut.goal === g}
                          onClick={() => handleRecalc({ goal: g })}
                        >
                          {GOAL_LABELS[g]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field">
                    <span className="field__label">Quỹ thời gian</span>
                    <div className="pill-group">
                      {(['lt5', '5_10', 'gt10'] as const).map((h) => (
                        <button
                          key={h}
                          type="button"
                          className="chip"
                          disabled={isRecalculating}
                          aria-pressed={astronaut.hours_per_week === h}
                          onClick={() => handleRecalc({ hours_per_week: h })}
                        >
                          {TIME_BAND_LABELS[h]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field">
                    <span className="field__label">Vai trò chính</span>
                    <div className="pill-group">
                      {ALL_ROLES.map((r) => (
                        <button
                          key={r}
                          type="button"
                          className="chip chip--white"
                          disabled={isRecalculating}
                          aria-pressed={astronaut.primary_role === r}
                          onClick={() => handleRecalc({ primary_role: r })}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Subtle Collapsed System Info Toggle */}
                <div>
                  <button
                    type="button"
                    className="breakdown-toggle"
                    aria-expanded={showTelemetry}
                    onClick={() => setShowTelemetry((prev) => !prev)}
                  >
                    <span>Chi tiết xử lý</span>
                    {showTelemetry ? (
                      <ChevronUp size={13} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={13} aria-hidden="true" />
                    )}
                  </button>
                  {showTelemetry && (
                    <div className="telemetry-strip" style={{ marginTop: '10px' }}>
                      <span className={`badge ${execMeta.badgeClass}`}>{execMeta.label}</span>
                      <span>{astronaut.telemetry.model_name}</span>
                      <span>·</span>
                      <span>{astronaut.telemetry.latency_ms} ms</span>
                    </div>
                  )}
                </div>
              </div>
            </aside>

            {/* Right Column: 4-Axis Radar Spotlight + Compact Skill Chips */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {/* 4-Axis Radar Spotlight */}
              <section className="surface-card panel">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Radar size={18} className="text-coral" aria-hidden="true" />
                  <h2 className="heading-card">Radar 4 trục</h2>
                </div>

                <div className="radar-wrap">
                  <InteractiveFourAxisRadar scores={astronaut.radar_scores} />

                  <div style={{ display: 'grid', gap: '14px' }}>
                    {ALL_ROLES.map((axis) => {
                      const score = astronaut.radar_scores[axis] ?? 1.5;
                      return (
                        <div key={axis} className="skill-bar-row">
                          <div className="skill-bar-row__meta">
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                              {ROLE_META[axis].label}
                            </span>
                            <span className="mono" style={{ fontWeight: 700, color: 'var(--coral)' }}>
                              {score.toFixed(1)}/10
                            </span>
                          </div>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${Math.min(100, score * 10)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Compact Skill Chips with +N Overflow */}
              <section className="surface-card panel">
                <div className="card-top-row" style={{ alignItems: 'center' }}>
                  <h2 className="heading-card">Kỹ năng ({astronaut.skills.length})</h2>
                  {astronaut.skills.length > 0 && (
                    <button
                      type="button"
                      className="breakdown-toggle"
                      aria-expanded={showQuotes}
                      onClick={() => setShowQuotes((prev) => !prev)}
                    >
                      <span>Trích dẫn CV</span>
                      {showQuotes ? (
                        <ChevronUp size={13} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={13} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                {astronaut.skills.length === 0 ? (
                  <p style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
                    Chưa trích xuất được kỹ năng cụ thể. Hãy chọn vai trò chính ở bên trái.
                  </p>
                ) : (
                  <>
                    <div className="skill-chips">
                      {visibleSkills.map((skill) => (
                        <span
                          key={skill.skill_key}
                          className="skill-chip"
                          title={`“${skill.evidence_quote}”`}
                        >
                          <span className={`role-pill ${ROLE_META[skill.axis].toneClass}`} style={{ padding: '2px 7px', fontSize: '10.5px' }}>
                            {skill.axis}
                          </span>
                          <span>{skill.display_name}</span>
                          <span className="skill-chip__score">{skill.radar_score.toFixed(1)}</span>
                        </span>
                      ))}
                      {hiddenSkillCount > 0 && (
                        <button
                          type="button"
                          className="skill-chip skill-chip--more"
                          onClick={() => setShowAllSkills((prev) => !prev)}
                        >
                          {showAllSkills ? 'Thu gọn' : `+${hiddenSkillCount}`}
                        </button>
                      )}
                    </div>

                    {showQuotes && (
                      <div className="breakdown-drawer">
                        {astronaut.skills.map((skill) => (
                          <div key={`q-${skill.skill_key}`} style={{ display: 'grid', gap: '4px' }}>
                            <span style={{ fontSize: '12.5px', fontWeight: 600 }}>
                              {skill.display_name}{' '}
                              <span className="mono" style={{ color: 'var(--text-muted)' }}>
                                · Tier {skill.evidence_tier}
                              </span>
                            </span>
                            <blockquote className="evidence-quote">
                              “{skill.evidence_quote}”
                            </blockquote>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* Compact Ambiguities Warning */}
              {astronaut.ambiguities.length > 0 && (
                <section className="ambiguity-box" role="note">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>Lưu ý từ CV</span>
                  </div>
                  <ul>
                    {astronaut.ambiguities.map((note, idx) => (
                      <li key={`${idx}-${note.slice(0, 18)}`}>{note}</li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Next Step Actions */}
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '12px' }}>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => onNavigate('review')}
                >
                  Đánh giá đồng đội
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  onClick={() => onNavigate('match')}
                >
                  Xem Phi thuyền &amp; Nhiệm vụ
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
