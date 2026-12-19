import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { type FlowId, GOAL_LABELS, TIME_BAND_LABELS } from '../data/mockData';
import {
  ALL_ROLES,
  type CrewScoreBreakdown,
  type GoalType,
  type MissionScoreBreakdown,
  type OnboardResponse,
  type RoleType,
  type TimeBand,
} from '../types/api';

interface SmartMatchFlowProps {
  sessionData: OnboardResponse | null;
  isRecalculating: boolean;
  joiningCrewId: string | null;
  onRecalculate: (changes: {
    goal: GoalType;
    hours_per_week: TimeBand;
    primary_role: RoleType;
  }) => Promise<void>;
  onJoinCrew: (crewId: string) => Promise<void>;
  onNavigate: (flow: FlowId) => void;
}

function missionMonogram(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatPct(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function renderCrewBreakdown(breakdown: CrewScoreBreakdown) {
  return (
    <div className="mcda-strip" aria-label="Chi tiết điểm đội thi">
      <span className="mcda-pill">
        Bù trừ vai trò 40%: <strong>{formatPct(breakdown.role_complement)}%</strong>
      </span>
      <span className="mcda-pill">
        Mục tiêu &amp; Thời gian 35%: <strong>{formatPct(breakdown.goal_time_alignment)}%</strong>
      </span>
      <span className="mcda-pill">
        Uy tín 25%: <strong>{formatPct(breakdown.trust_score)}%</strong>
      </span>
    </div>
  );
}

function renderMissionBreakdown(breakdown: MissionScoreBreakdown) {
  return (
    <div className="mcda-strip" aria-label="Chi tiết điểm cuộc thi">
      <span className="mcda-pill">
        Kỹ năng 35%: <strong>{formatPct(breakdown.skill_match)}%</strong>
      </span>
      <span className="mcda-pill">
        Yêu cầu 25%: <strong>{formatPct(breakdown.requirement_match)}%</strong>
      </span>
      <span className="mcda-pill">
        Kinh nghiệm 20%: <strong>{formatPct(breakdown.experience_match)}%</strong>
      </span>
      <span className="mcda-pill">
        Thời gian 10%: <strong>{formatPct(breakdown.timeline_match)}%</strong>
      </span>
      <span className="mcda-pill">
        Lĩnh vực 10%: <strong>{formatPct(breakdown.category_match)}%</strong>
      </span>
    </div>
  );
}

export function SmartMatchFlow({
  sessionData,
  isRecalculating,
  joiningCrewId,
  onRecalculate,
  onJoinCrew,
  onNavigate,
}: SmartMatchFlowProps) {
  const [expandedCrews, setExpandedCrews] = useState<Record<string, boolean>>({});
  const [expandedMissions, setExpandedMissions] = useState<Record<string, boolean>>({});

  if (!sessionData) {
    return (
      <section className="flow-workspace">
        <div className="container">
          <div className="surface-card empty-state">
            <span className="badge badge--buddy">
              <Sparkles size={12} aria-hidden="true" />
              Team Pool &amp; Mission Radar
            </span>
            <h1 className="heading-section">Chưa có Astronaut Pass</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Tải CV để xem gợi ý Phi thuyền và Nhiệm vụ phù hợp.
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

  const {
    astronaut_pass: astronaut,
    top_crews,
    top_missions,
    all_crews_count,
    all_missions_count,
  } = sessionData;
  const isHighDropoutRisk =
    astronaut.trust.high_dropout_risk || astronaut.trust.dropout_incidents >= 2;

  const triggerRecalc = (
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
    void onRecalculate({ goal: nextGoal, hours_per_week: nextHours, primary_role: nextRole });
  };

  const toggleCrewDetails = (crewId: string) => {
    setExpandedCrews((prev) => ({ ...prev, [crewId]: !prev[crewId] }));
  };

  const toggleMissionDetails = (missionId: string) => {
    setExpandedMissions((prev) => ({ ...prev, [missionId]: !prev[missionId] }));
  };

  return (
    <div>
      <section className="page-opener">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: '8px' }}>
            <span className="eyebrow__dot" />
            Team Pool &amp; Mission Radar
          </span>
          <div className="page-opener__grid">
            <h1 className="display-page">
              Gợi ý cho <span className="text-coral">{astronaut.display_name}</span>
            </h1>
            <p className="page-opener__lede mono">
              {all_crews_count} phi thuyền · {all_missions_count} nhiệm vụ
            </p>
          </div>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          {/* Clean Inline Filter Ribbon */}
          <div className="surface-card filter-bar">
            <div className="filter-bar__groups">
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  marginRight: '4px',
                }}
              >
                <SlidersHorizontal size={13} className="text-coral" aria-hidden="true" />
                Lọc:
              </span>

              {(['try_hard', 'explore'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className="chip"
                  disabled={isRecalculating}
                  aria-pressed={astronaut.goal === g}
                  onClick={() => triggerRecalc({ goal: g })}
                >
                  {GOAL_LABELS[g]}
                </button>
              ))}

              <span className="filter-bar__sep" aria-hidden="true" />

              {(['lt5', '5_10', 'gt10'] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  className="chip"
                  disabled={isRecalculating}
                  aria-pressed={astronaut.hours_per_week === h}
                  onClick={() => triggerRecalc({ hours_per_week: h })}
                >
                  {TIME_BAND_LABELS[h]}
                </button>
              ))}

              <span className="filter-bar__sep" aria-hidden="true" />

              {ALL_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className="chip chip--white"
                  disabled={isRecalculating}
                  aria-pressed={astronaut.primary_role === r}
                  onClick={() => triggerRecalc({ primary_role: r })}
                >
                  {r}
                </button>
              ))}
            </div>

            {isRecalculating && (
              <span className="mono" style={{ fontSize: '12px', color: 'var(--coral)' }}>
                Đang cập nhật…
              </span>
            )}
          </div>

          <div className="match-grid">
            {/* Left Column: Top 3 Spaceships */}
            <div className="col-stack">
              <div className="col-heading">
                <h2 className="heading-card" style={{ fontSize: '18px' }}>
                  Phi thuyền phù hợp
                </h2>
                <span className="badge badge--neutral mono">Top {top_crews.length}</span>
              </div>

              {isHighDropoutRisk && (
                <div className="dropout-warning-banner" role="alert">
                  <AlertTriangle
                    size={15}
                    style={{ flexShrink: 0, marginTop: '2px' }}
                    aria-hidden="true"
                  />
                  <span>
                    Cảnh báo uy tín: Hồ sơ có rủi ro bỏ cuộc cao — Trưởng nhóm sẽ duyệt thủ công.
                  </span>
                </div>
              )}

              {top_crews.map((crew) => {
                const isJoining = joiningCrewId === crew.crew_id;
                const isJoined = crew.join_status === 'joined' || crew.join_status === 'requested';
                const isExpanded = Boolean(expandedCrews[crew.crew_id]);

                return (
                  <article
                    key={crew.crew_id}
                    className="surface-card surface-card--interactive crew-card"
                  >
                    {/* Title + Match % */}
                    <div className="card-top-row">
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {crew.ship_name}
                        </h3>
                        <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {crew.mission_name}
                        </p>
                      </div>
                      <span className="badge badge--coral mono" style={{ fontSize: '13px', padding: '5px 11px' }}>
                        {crew.match_percent}%
                      </span>
                    </div>

                    {/* Max 3 Key Tags: Open Seat Role, Time, Crew Trust */}
                    <div className="tag-row">
                      {crew.is_last_seat_to_launch && crew.matched_seat_role ? (
                        <span className="badge badge--emerald">
                          <Flame size={11} aria-hidden="true" />
                          Ghế cuối · {crew.matched_seat_role}
                        </span>
                      ) : crew.open_seats.length > 0 ? (
                        <span className={`badge ${crew.fills_open_seat ? 'badge--emerald' : 'badge--neutral'}`}>
                          Cần: {crew.open_seats.join(', ')}
                        </span>
                      ) : (
                        <span className="badge badge--emerald">
                          Đủ {crew.max_seats}/{crew.max_seats}
                        </span>
                      )}

                      <span className="badge badge--neutral mono">
                        <Clock size={11} aria-hidden="true" />
                        {TIME_BAND_LABELS[crew.hours_per_week]}
                      </span>

                      <span className="badge badge--amber mono">
                        <Star size={11} fill="currentColor" aria-hidden="true" />
                        {crew.avg_crew_trust.toFixed(1)}★
                      </span>
                    </div>

                    {/* 1 Short Reason Line */}
                    <p className="match-reason">{crew.explanation}</p>

                    {/* Subtle Breakdown Toggle + Primary CTA */}
                    <div className="card-actions-row">
                      <button
                        type="button"
                        className="breakdown-toggle"
                        aria-expanded={isExpanded}
                        onClick={() => toggleCrewDetails(crew.crew_id)}
                      >
                        <span>Chi tiết điểm</span>
                        {isExpanded ? (
                          <ChevronUp size={14} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={14} aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isJoining || isJoined}
                        className={`btn btn--sm ${isJoined ? 'btn--success' : 'btn--white'}`}
                        onClick={() => void onJoinCrew(crew.crew_id)}
                      >
                        {isJoining ? (
                          <>
                            <Loader2 size={14} className="spin" aria-hidden="true" />
                            Đang gửi…
                          </>
                        ) : isJoined ? (
                          <>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            Đã gửi yêu cầu
                          </>
                        ) : (
                          <>
                            Xin lên tàu
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </div>

                    {/* Collapsible Score & Seat Details */}
                    {isExpanded && (
                      <div className="breakdown-drawer">
                        {renderCrewBreakdown(crew.score_breakdown)}
                        <div className="tag-row" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          <span>
                            Đã có: {crew.filled_roles.join(', ')} ({crew.filled_roles.length}/
                            {crew.max_seats})
                          </span>
                        </div>
                        {crew.ripple_impact_note && (
                          <p style={{ fontSize: '12.5px', color: 'var(--buddy-bright)' }}>
                            {crew.ripple_impact_note}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Right Column: Top 3 Missions */}
            <div className="col-stack">
              <div className="col-heading">
                <h2 className="heading-card" style={{ fontSize: '18px' }}>
                  Nhiệm vụ nổi bật
                </h2>
                <span className="badge badge--buddy">Mission Radar</span>
              </div>

              {top_missions.map((mission) => {
                const isExpanded = Boolean(expandedMissions[mission.mission_id]);

                return (
                  <article
                    key={mission.mission_id}
                    className="surface-card surface-card--interactive mission-card"
                  >
                    {/* Title + Match % */}
                    <div className="card-top-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <div className="mission-monogram" aria-hidden="true">
                          {missionMonogram(mission.name)}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h3 style={{ fontSize: '15.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                            {mission.name}
                          </h3>
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {mission.category}
                          </p>
                        </div>
                      </div>
                      <span className="badge badge--coral mono" style={{ fontSize: '13px', padding: '5px 10px' }}>
                        {mission.match_percent}%
                      </span>
                    </div>

                    {/* Max 3 Key Tags: Deadline, Prize, Roles */}
                    <div className="tag-row">
                      <span className="badge badge--neutral">
                        <Calendar size={11} aria-hidden="true" />
                        {mission.deadline_label}
                      </span>
                      <span className="badge badge--amber">
                        <Trophy size={11} aria-hidden="true" />
                        {mission.prize_pool_label}
                      </span>
                      <span className="badge badge--neutral">
                        {mission.required_roles.join(' · ')}
                      </span>
                    </div>

                    {/* 1 Short Reason Line */}
                    <p className="match-reason">{mission.explanation}</p>

                    {/* Subtle Breakdown Toggle + Primary Action */}
                    <div className="card-actions-row">
                      <button
                        type="button"
                        className="breakdown-toggle"
                        aria-expanded={isExpanded}
                        onClick={() => toggleMissionDetails(mission.mission_id)}
                      >
                        <span>Chi tiết điểm</span>
                        {isExpanded ? (
                          <ChevronUp size={14} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={14} aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onNavigate('review')}
                      >
                        Đánh giá đội
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>

                    {/* Collapsible 5-Criteria Breakdown */}
                    {isExpanded && (
                      <div className="breakdown-drawer">
                        {renderMissionBreakdown(mission.score_breakdown)}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
