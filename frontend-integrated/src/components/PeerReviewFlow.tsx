import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  Lock,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { badgeClassForTone, type FlowId, PRAISE_TAGS } from '../data/mockData';
import type {
  AstronautPass,
  PeerReviewItem,
  PeerReviewRequest,
} from '../types/api';

interface PeerReviewFlowProps {
  astronaut: AstronautPass | null;
  reviewHistory: PeerReviewItem[];
  privacyPolicyNote: string | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onLoadHistory: (astronautId: string) => Promise<void>;
  onSubmitReview: (payload: PeerReviewRequest) => Promise<void>;
  onNavigate: (flow: FlowId) => void;
}

function StarCriteriaRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (next: number) => void;
}) {
  return (
    <div className="review-criteria-row">
      <span style={{ fontWeight: 600, fontSize: '13.5px' }}>{label}</span>
      <div className="stars" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= value;
          return (
            <button
              key={star}
              type="button"
              disabled={disabled}
              className={`star-btn ${filled ? 'star-btn--filled' : ''}`}
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} sao cho ${label}`}
              onClick={() => onChange(star)}
            >
              <Star size={19} fill={filled ? 'currentColor' : 'none'} strokeWidth={1.8} />
            </button>
          );
        })}
        <span
          className="mono"
          style={{ marginLeft: '6px', fontSize: '12.5px', fontWeight: 700, color: 'var(--amber)' }}
        >
          {value}/5
        </span>
      </div>
    </div>
  );
}

export function PeerReviewFlow({
  astronaut,
  reviewHistory,
  privacyPolicyNote,
  isSubmitting,
  errorMessage,
  onLoadHistory,
  onSubmitReview,
  onNavigate,
}: PeerReviewFlowProps) {
  const [reviewerName, setReviewerName] = useState('Trần Anh Quân');
  const [missionName, setMissionName] = useState('HACK@HUSTLY AI Sprint');
  const [deadlineScore, setDeadlineScore] = useState(5);
  const [contributionScore, setContributionScore] = useState(5);
  const [communicationScore, setCommunicationScore] = useState(5);
  const [droppedOut, setDroppedOut] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Đúng deadline', 'Chủ động trao đổi']);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (astronaut) {
      void onLoadHistory(astronaut.astronaut_id);
    }
  }, [astronaut, onLoadHistory]);

  if (!astronaut) {
    return (
      <section className="flow-workspace">
        <div className="container">
          <div className="surface-card empty-state">
            <span className="badge badge--buddy">
              <Sparkles size={12} aria-hidden="true" />
              Đánh giá đồng đội
            </span>
            <h1 className="heading-section">Chưa có Astronaut Pass</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Tải CV trước để chấm điểm đồng đội và theo dõi uy tín.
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

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const tagPrefix = selectedTags.length > 0 ? `[${selectedTags.join(' · ')}] ` : '';
    const fullComment = `${tagPrefix}${comment.trim()}`.trim();
    await onSubmitReview({
      astronaut_id: astronaut.astronaut_id,
      reviewer_name: reviewerName.trim() || 'Anonymous Crewmate',
      mission_name: missionName.trim() || 'HACK@HUSTLY AI Sprint',
      deadline_score: deadlineScore,
      contribution_score: contributionScore,
      communication_score: communicationScore,
      dropped_out: droppedOut,
      comment: fullComment,
    });
    setComment('');
  };

  return (
    <div>
      <section className="page-opener">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: '8px' }}>
            <span className="eyebrow__dot" />
            Đánh giá đồng đội
          </span>
          <h1 className="display-page">
            Uy tín của <span className="text-coral">{astronaut.display_name}</span>
          </h1>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          <div className="pass-grid">
            {/* Left: Clean KPI Summary */}
            <aside className="surface-card panel">
              <div className="card-top-row" style={{ alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>
                  ĐIỂM UY TÍN
                </span>
                <span className={`badge ${badgeClassForTone(astronaut.trust.badge_tone)}`}>
                  {astronaut.trust.badge_tone === 'rose' ? (
                    <ShieldAlert size={12} aria-hidden="true" />
                  ) : (
                    <Shield size={12} aria-hidden="true" />
                  )}
                  {astronaut.trust.badge_label}
                </span>
              </div>

              <div className="tabular" style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                <span style={{ fontSize: '42px', fontWeight: 800, lineHeight: 1 }}>
                  {astronaut.trust.effective_rating.toFixed(2)}
                </span>
                <Star size={24} fill="var(--amber)" color="var(--amber)" aria-hidden="true" />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '10px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    padding: '12px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--surface-nested)',
                    border: '1px solid var(--border-nested)',
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Khởi điểm</div>
                  <div className="mono" style={{ fontWeight: 700, marginTop: '3px' }}>
                    {astronaut.trust.prior_rating.toFixed(1)}★
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--surface-nested)',
                    border: '1px solid var(--border-nested)',
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Đánh giá</div>
                  <div className="mono" style={{ fontWeight: 700, marginTop: '3px' }}>
                    {astronaut.trust.review_count}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--surface-nested)',
                    border: '1px solid var(--border-nested)',
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Bỏ cuộc</div>
                  <div
                    className="mono"
                    style={{
                      fontWeight: 700,
                      marginTop: '3px',
                      color:
                        astronaut.trust.dropout_incidents >= 2
                          ? 'var(--rose)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {astronaut.trust.dropout_incidents}
                  </div>
                </div>
              </div>

              <div className="privacy-line" title={privacyPolicyNote ?? undefined}>
                <Lock size={13} style={{ color: 'var(--buddy-bright)', flexShrink: 0 }} aria-hidden="true" />
                <span>Đánh giá ẩn danh hai chiều, chỉ hiển thị điểm tổng hợp.</span>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onNavigate('pass')}
                >
                  Astronaut Pass
                </button>
                <button
                  type="button"
                  className="btn btn--white btn--sm"
                  onClick={() => onNavigate('match')}
                >
                  Xem Phi thuyền
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              </div>
            </aside>

            {/* Right: Clean Interactive Form & History */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              <form className="surface-card panel" onSubmit={handleSubmit}>
                <h2 className="heading-card">Gửi đánh giá</h2>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: '14px',
                  }}
                >
                  <div className="field">
                    <label htmlFor="reviewer-name" className="field__label">
                      Người đánh giá
                    </label>
                    <input
                      id="reviewer-name"
                      type="text"
                      className="field__input"
                      disabled={isSubmitting}
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="mission-name" className="field__label">
                      Cuộc thi
                    </label>
                    <input
                      id="mission-name"
                      type="text"
                      className="field__input"
                      disabled={isSubmitting}
                      value={missionName}
                      onChange={(e) => setMissionName(e.target.value)}
                    />
                  </div>
                </div>

                {/* 3 Clean Star Rows */}
                <div style={{ display: 'grid', gap: '10px' }}>
                  <StarCriteriaRow
                    label="Đúng hạn"
                    value={deadlineScore}
                    disabled={isSubmitting}
                    onChange={setDeadlineScore}
                  />
                  <StarCriteriaRow
                    label="Đóng góp"
                    value={contributionScore}
                    disabled={isSubmitting}
                    onChange={setContributionScore}
                  />
                  <StarCriteriaRow
                    label="Giao tiếp"
                    value={communicationScore}
                    disabled={isSubmitting}
                    onChange={setCommunicationScore}
                  />
                </div>

                {/* Dropout Toggle */}
                <label className="dropout-box">
                  <input
                    type="checkbox"
                    checked={droppedOut}
                    disabled={isSubmitting}
                    onChange={(e) => setDroppedOut(e.target.checked)}
                    style={{ accentColor: 'var(--rose)', width: '16px', height: '16px' }}
                  />
                  <span>Báo cáo bỏ cuộc giữa chừng</span>
                </label>

                {/* Quick Praise Tags */}
                <div className="field">
                  <span className="field__label">Điểm nổi bật</span>
                  <div className="pill-group">
                    {PRAISE_TAGS.map((tag) => {
                      const pressed = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          className="chip"
                          aria-pressed={pressed}
                          disabled={isSubmitting}
                          onClick={() => toggleTag(tag)}
                        >
                          {pressed && <Check size={12} aria-hidden="true" />}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Comment */}
                <div className="field">
                  <label htmlFor="review-comment" className="field__label">
                    Ghi chú (tùy chọn)
                  </label>
                  <textarea
                    id="review-comment"
                    className="field__textarea"
                    maxLength={400}
                    disabled={isSubmitting}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Nhận xét ngắn gọn về quá trình làm việc..."
                  />
                </div>

                {errorMessage && (
                  <div className="error-box" role="alert">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <AlertTriangle size={15} aria-hidden="true" />
                      <span>{errorMessage}</span>
                    </div>
                  </div>
                )}

                <button type="submit" className="btn btn--primary btn--lg" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="spin" aria-hidden="true" />
                      Đang gửi...
                    </>
                  ) : (
                    <>
                      <Send size={15} aria-hidden="true" />
                      Gửi đánh giá
                    </>
                  )}
                </button>
              </form>

              {/* Review History */}
              <section className="surface-card panel">
                <h2 className="heading-card">Lịch sử ({reviewHistory.length})</h2>

                {reviewHistory.length === 0 ? (
                  <p style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
                    Chưa có đánh giá nào.
                  </p>
                ) : (
                  <div className="evidence-list">
                    {reviewHistory.map((item) => (
                      <article key={item.review_id} className="evidence-item">
                        <div className="card-top-row" style={{ alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '13.5px' }}>{item.reviewer_name}</strong>
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              · {item.mission_name}
                            </span>
                          </div>
                          <div className="tag-row">
                            {item.dropped_out && (
                              <span className="badge badge--rose">Bỏ cuộc</span>
                            )}
                            <span className="badge badge--amber mono">
                              {item.weighted_score.toFixed(1)}★
                            </span>
                          </div>
                        </div>
                        {item.comment && (
                          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                            “{item.comment}”
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
