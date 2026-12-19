import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Info,
  Loader2,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import {
  type FlowId,
  GOAL_LABELS,
  ROLE_META,
  TIME_BAND_LABELS,
} from '../data/mockData';
import {
  ALL_ROLES,
  type GoalType,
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

const COVER_TONES = [
  'crew-card__cover--terracotta',
  'crew-card__cover--olive',
  'crew-card__cover--slate',
] as const;

function missionMonogram(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function SmartMatchFlow({
  sessionData,
  isRecalculating,
  joiningCrewId,
  onRecalculate,
  onJoinCrew,
  onNavigate,
}: SmartMatchFlowProps) {
  if (!sessionData) {
    return (
      <section className="flow-workspace">
        <div className="container">
          <div className="surface-card empty-state">
            <span className="badge badge--buddy">
              <Sparkles size={12} aria-hidden="true" />
              Team Pool &amp; Mission Radar
            </span>
            <h1 className="heading-section">Tạo Astronaut Pass để mở khóa Radar ghép đội</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Hệ thống cần hồ sơ kỹ năng từ CV PDF hoặc CV mẫu để tính độ khớp bù trừ ghế trống theo
              vai trò và mục tiêu của bạn.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => onNavigate('onboarding')}
            >
              Khởi tạo Astronaut Pass
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    );
  }

  const { astronaut_pass: astronaut, top_crews, top_missions, all_crews_count, all_missions_count } =
    sessionData;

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

  return (
    <div>
      <section className="page-opener">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: '10px' }}>
            <span className="eyebrow__dot" />
            Bước 03 · Hustlyspace Team Pool &amp; Competition Feed
          </span>
          <div className="page-opener__grid">
            <h1 className="display-page">
              Phi thuyền &amp; Nhiệm vụ khớp nhất cho{' '}
              <span className="text-coral">{astronaut.display_name}</span>
            </h1>
            <p className="page-opener__lede">
              Thay thẻ “1 open” mù mờ bằng sơ đồ ghế trống theo vai trò, công thức bù trừ 40/35/25
              và tín hiệu mở khóa đội sẵn sàng cất cánh.
            </p>
          </div>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          {/* Synthetic Pool Honesty Banner */}
          <div className="honesty-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Info size={16} style={{ color: 'var(--coral)', flexShrink: 0 }} aria-hidden="true" />
              <strong style={{ color: 'var(--text-primary)' }}>
                Dữ liệu Đội &amp; Cuộc thi mô phỏng (Synthetic Pool)
              </strong>
              <span>
                · Đang quét {all_crews_count} Phi thuyền &amp; {all_missions_count} Hành tinh cuộc
                thi
              </span>
            </div>
            <span className="mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              Match = 40% Bù trừ · 35% Cam kết · 25% Uy tín
            </span>
          </div>

          {/* Inline 0-Token Filter Ribbon */}
          <div
            className="surface-card"
            style={{
              padding: '14px 18px',
              marginBottom: '22px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginRight: '4px',
                }}
              >
                <SlidersHorizontal size={13} className="text-coral" aria-hidden="true" />
                Lọc nhanh (0 token):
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

              <span style={{ color: 'var(--border-hover)' }}>|</span>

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

              <span style={{ color: 'var(--border-hover)' }}>|</span>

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
                Đang tính lại…
              </span>
            )}
          </div>

          <div className="match-grid">
            {/* Left / Main: Top 3 Complementary Crews (Upgraded Team Pool Cards) */}
            <div className="col-stack">
              <div className="col-heading">
                <div>
                  <h2 className="heading-card" style={{ fontSize: '18px' }}>
                    Top 3 Phi thuyền phù hợp nhất (Team Pool)
                  </h2>
                  <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Ưu tiên ghép đúng ghế trống &amp; các đội sắp đủ 4/4 để cất cánh
                  </p>
                </div>
                <span className="badge badge--neutral mono">TOP {top_crews.length}</span>
              </div>

              {top_crews.map((crew, index) => {
                const isJoining = joiningCrewId === crew.crew_id;
                const isJoined = crew.join_status === 'joined' || crew.join_status === 'requested';
                const rolePct = Math.round((crew.score_breakdown.role_complement ?? 0) * 100);
                const commitPct = Math.round((crew.score_breakdown.commitment_alignment ?? 0) * 100);
                const trustPct = Math.round((crew.score_breakdown.trust_component ?? 0) * 100);
                let matchedHighlighted = false;

                return (
                  <article
                    key={crew.crew_id}
                    className="surface-card surface-card--interactive crew-card"
                  >
                    {/* Muted Warm Hustlyspace Cover Strip */}
                    <div
                      className={`crew-card__cover ${COVER_TONES[index % COVER_TONES.length]}`}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                        {crew.is_last_seat_to_launch ? (
                          <span className="badge badge--emerald">
                            <Flame size={12} aria-hidden="true" />
                            SẮP CẤT CÁNH · GHẾ CUỐI
                          </span>
                        ) : (
                          <span className="badge badge--neutral">
                            <Users size={11} aria-hidden="true" />
                            Đang mở {crew.open_seats.length} ghế
                          </span>
                        )}
                        <span className="badge badge--amber mono">
                          <Star size={11} fill="currentColor" aria-hidden="true" />
                          {crew.avg_crew_trust.toFixed(1)}★
                        </span>
                      </div>

                      <div className="match-score-pill">
                        <span>{crew.match_percent}%</span>
                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--coral)' }}>
                          Match
                        </span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="crew-card__content">
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                          }}
                        >
                          <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)' }}>
                            {crew.ship_name}
                          </h3>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <span className="badge badge--neutral">{GOAL_LABELS[crew.goal]}</span>
                            <span className="badge badge--neutral mono">
                              {TIME_BAND_LABELS[crew.hours_per_week]}
                            </span>
                          </div>
                        </div>
                        <p style={{ fontSize: '13px', color: 'var(--coral)', fontWeight: 600, marginTop: '3px' }}>
                          {crew.mission_name}
                        </p>
                      </div>

                      {/* Visual Seat Map replacing blind "1 open" */}
                      <div className="seat-map">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '11.5px',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Sơ đồ ghế ({crew.filled_roles.length}/{crew.max_seats} đã lấp)
                          </span>
                          <span>{crew.open_seats.length} ghế trống</span>
                        </div>
                        <div className="seat-map__row">
                          {crew.filled_roles.map((r, i) => (
                            <span key={`f-${r}-${i}`} className="seat-chip seat-chip--filled">
                              {r}
                            </span>
                          ))}
                          {crew.open_seats.map((r, i) => {
                            const isMatch =
                              crew.fills_open_seat &&
                              crew.matched_seat_role === r &&
                              !matchedHighlighted;
                            if (isMatch) matchedHighlighted = true;
                            return (
                              <span
                                key={`o-${r}-${i}`}
                                className={`seat-chip ${
                                  isMatch ? 'seat-chip--matched' : 'seat-chip--open'
                                }`}
                              >
                                + Trống: {r}
                                {isMatch && ' · Bạn khớp'}
                              </span>
                            );
                          })}
                          {crew.open_seats.length === 0 && (
                            <span className="seat-chip seat-chip--matched">
                              <Rocket size={12} aria-hidden="true" />
                              Đủ {crew.max_seats}/{crew.max_seats} sẵn sàng cất cánh
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Compact 3-Part Formula Strip */}
                      <div className="formula-strip">
                        <span className="formula-chip">
                          Bù trừ vai trò 40%: <strong>{rolePct}%</strong>
                        </span>
                        <span className="formula-chip">
                          Mục tiêu &amp; Thời gian 35%: <strong>{commitPct}%</strong>
                        </span>
                        <span className="formula-chip">
                          Uy tín 25%: <strong>{trustPct}%</strong>
                        </span>
                      </div>

                      {/* Vietnamese Explanation */}
                      <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                        {crew.explanation}
                      </p>

                      {/* Ripple Impact Note */}
                      {crew.ripple_impact_note && (
                        <div className="ripple-callout">
                          <Sparkles size={14} style={{ marginTop: '2px', flexShrink: 0 }} />
                          <span>{crew.ripple_impact_note}</span>
                        </div>
                      )}

                      {/* Footer with Crisp White Pill CTA */}
                      <div className="crew-card__foot">
                        <span className="mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          {crew.crew_id}
                        </span>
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
                              Đã gửi tín hiệu lên tàu ✓
                            </>
                          ) : (
                            <>
                              Xin lên tàu
                              <ArrowUpRight size={14} aria-hidden="true" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Right Column: Top 3 Competitions (Hustlyspace Home Style) */}
            <div className="col-stack">
              <div className="col-heading">
                <div>
                  <h2 className="heading-card" style={{ fontSize: '18px' }}>
                    Top 3 Hành tinh / Nhiệm vụ
                  </h2>
                  <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Cuộc thi gợi ý theo trục kỹ năng mạnh nhất của bạn
                  </p>
                </div>
                <span className="badge badge--buddy">hustly buddy</span>
              </div>

              {top_missions.map((mission) => (
                <article
                  key={mission.mission_id}
                  className="surface-card surface-card--interactive mission-card"
                >
                  <div className="mission-card__head">
                    <div className="mission-monogram" aria-hidden="true">
                      {missionMonogram(mission.name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: '6px',
                          marginBottom: '5px',
                        }}
                      >
                        <span className="badge badge--emerald">Open</span>
                        <span className="badge badge--coral mono">{mission.match_percent}% Match</span>
                        <span className="badge badge--buddy">hustly buddy fit</span>
                      </div>
                      <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {mission.name}
                      </h3>
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {mission.category} · Hành tinh {mission.planet_theme}
                      </p>
                    </div>
                  </div>

                  {/* Deadline, Prize & Intensity Pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                    <span className="badge badge--amber">
                      <Trophy size={11} aria-hidden="true" />
                      {mission.prize_pool_label}
                    </span>
                    <span className="badge badge--neutral">
                      <Calendar size={11} aria-hidden="true" />
                      {mission.deadline_label}
                    </span>
                    <span className="badge badge--neutral mono">
                      <Clock size={11} aria-hidden="true" />
                      {TIME_BAND_LABELS[mission.intensity]}
                    </span>
                  </div>

                  {/* Required Roles */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Vai trò cần:</span>
                    {mission.required_roles.map((role) => (
                      <span key={role} className={`role-pill ${ROLE_META[role].toneClass}`}>
                        {role}
                      </span>
                    ))}
                  </div>

                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.55,
                      paddingTop: '10px',
                      borderTop: '1px solid var(--border)',
                    }}
                  >
                    {mission.explanation}
                  </p>
                </article>
              ))}

              {/* Bridge Card to Peer Review */}
              <div
                className="surface-card"
                style={{
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  borderColor: 'var(--buddy-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={16} style={{ color: 'var(--buddy-bright)' }} aria-hidden="true" />
                  <strong style={{ fontSize: '14px' }}>Kiểm thử vòng lặp Trust Score Bayes</strong>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Mô phỏng đánh giá đồng đội sau cuộc thi và quan sát thứ hạng Phi thuyền tự động
                  cập nhật theo điểm uy tín mới.
                </p>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  style={{ width: 'fit-content' }}
                  onClick={() => onNavigate('review')}
                >
                  Mở Đánh giá Đồng đội
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
