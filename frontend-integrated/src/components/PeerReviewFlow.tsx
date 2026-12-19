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
  weight,
  value,
  disabled,
  onChange,
}: {
  label: string;
  weight: string;
  value: number;
  disabled: boolean;
  onChange: (next: number) => void;
}) {
  return (
    <div className="review-criteria-row">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontWeight: 600, fontSize: '13.5px' }}>{label}</span>
        <span className="badge badge--neutral mono">{weight}</span>
      </div>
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
  const [reviewerName, setReviewerName] = useState('Trần Anh Quân (Đội trưởng)');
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
              Bayesian Trust &amp; Peer Review
            </span>
            <h1 className="heading-section">Khởi tạo Astronaut Pass để kiểm thử Peer Review</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Hãy nạp CV PDF hoặc chọn 1 CV mẫu trước để trải nghiệm cập nhật điểm uy tín Bayes và
              cảnh báo chống bỏ cuộc trực tiếp.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => onNavigate('onboarding')}
            >
              Mở trang Nạp CV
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
          <span className="eyebrow" style={{ marginBottom: '10px' }}>
            <span className="eyebrow__dot" />
            Bước 04 · Hệ thống Uy tín &amp; Chống Bùng Kèo (Bayesian Trust)
          </span>
          <div className="page-opener__grid">
            <h1 className="display-page">
              Đánh giá đồng đội cho <span className="text-coral">{astronaut.display_name}</span>
            </h1>
            <p className="page-opener__lede">
              Mỗi lượt đánh giá cập nhật điểm uy tín Bayes (trọng số tiên nghiệm m=2.0), tự động
              tính lại thứ hạng Phi thuyền và bật cảnh báo đỏ nếu bỏ cuộc ≥ 2 lần.
            </p>
          </div>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          <div className="pass-grid">
            {/* Left: Live Trust Summary & Double-Blind Privacy Card */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <section className="surface-card panel">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>
                    TRẠNG THÁI UY TÍN HIỆN TẠI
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
                  <span style={{ fontSize: '40px', fontWeight: 800, lineHeight: 1 }}>
                    {astronaut.trust.effective_rating.toFixed(2)}
                  </span>
                  <Star size={24} fill="var(--amber)" color="var(--amber)" aria-hidden="true" />
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '8px',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--surface-nested)',
                      border: '1px solid var(--border-nested)',
                    }}
                  >
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Prior</div>
                    <div className="mono" style={{ fontWeight: 700, marginTop: '2px' }}>
                      {astronaut.trust.prior_rating.toFixed(2)}★
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--surface-nested)',
                      border: '1px solid var(--border-nested)',
                    }}
                  >
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Đánh giá</div>
                    <div className="mono" style={{ fontWeight: 700, marginTop: '2px' }}>
                      {astronaut.trust.review_count}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '10px',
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
                        marginTop: '2px',
                        color: astronaut.trust.dropout_incidents >= 2 ? 'var(--rose)' : 'var(--text-primary)',
                      }}
                    >
                      {astronaut.trust.dropout_incidents}
                    </div>
                  </div>
                </div>

                {/* Double-Blind Privacy Notice */}
                <div className="ripple-callout">
                  <Lock size={15} style={{ marginTop: '2px', flexShrink: 0 }} aria-hidden="true" />
                  <div>
                    <div style={{ fontWeight: 700, marginBottom: '4px' }}>
                      Đánh giá ẩn danh hai chiều — chỉ mở khóa sau khi hoàn thành nhiệm vụ hoặc sau
                      7 ngày
                    </div>
                    {privacyPolicyNote && (
                      <div style={{ fontSize: '12px', opacity: 0.9 }}>{privacyPolicyNote}</div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => onNavigate('pass')}
                  >
                    Xem trên Pass
                  </button>
                  <button
                    type="button"
                    className="btn btn--white btn--sm"
                    onClick={() => onNavigate('match')}
                  >
                    Xem lại Phi thuyền
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </section>
            </div>

            {/* Right: Peer Review Submission Form & Persisted History */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <form className="surface-card panel" onSubmit={handleSubmit}>
                <div>
                  <h2 className="heading-card">Gửi đánh giá đồng đội mới</h2>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    Gửi nhiều lần (có thể bật cờ bỏ cuộc 2 lần) để quan sát điểm Bayes &amp; huy
                    hiệu thay đổi theo thời gian thực.
                  </p>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: '12px',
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
                      Nhiệm vụ / Cuộc thi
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

                {/* 3 Weighted Star Criteria */}
                <div style={{ display: 'grid', gap: '10px' }}>
                  <StarCriteriaRow
                    label="1. Đúng deadline"
                    weight="40%"
                    value={deadlineScore}
                    disabled={isSubmitting}
                    onChange={setDeadlineScore}
                  />
                  <StarCriteriaRow
                    label="2. Đóng góp thực tế"
                    weight="40%"
                    value={contributionScore}
                    disabled={isSubmitting}
                    onChange={setContributionScore}
                  />
                  <StarCriteriaRow
                    label="3. Giao tiếp & Phối hợp"
                    weight="20%"
                    value={communicationScore}
                    disabled={isSubmitting}
                    onChange={setCommunicationScore}
                  />
                </div>

                {/* Dropout Red-Flag Simulation */}
                <label className="dropout-box">
                  <input
                    type="checkbox"
                    checked={droppedOut}
                    disabled={isSubmitting}
                    onChange={(e) => setDroppedOut(e.target.checked)}
                    style={{ accentColor: 'var(--rose)', width: '16px', height: '16px' }}
                  />
                  <span>
                    Mô phỏng bỏ cuộc giữa chừng (Test cảnh báo đỏ — 2 lần kích hoạt High Dropout
                    Risk)
                  </span>
                </label>

                {/* Quick Praise Tags */}
                <div className="field">
                  <span className="field__label">Thẻ ghi nhận nhanh</span>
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

                {/* Comment */}
                <div className="field">
                  <label htmlFor="review-comment" className="field__label">
                    Nhận xét thêm (tùy chọn)
                  </label>
                  <textarea
                    id="review-comment"
                    className="field__textarea"
                    maxLength={400}
                    disabled={isSubmitting}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Ví dụ: Hoàn thành API & slide thuyết trình trước deadline, phối hợp cực tốt..."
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

                <button
                  type="submit"
                  className="btn btn--primary btn--lg"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="spin" aria-hidden="true" />
                      Đang cập nhật Trust Score Bayes...
                    </>
                  ) : (
                    <>
                      <Send size={15} aria-hidden="true" />
                      Gửi đánh giá &amp; Cập nhật Uy tín
                    </>
                  )}
                </button>
              </form>

              {/* Persisted Review History */}
              <section className="surface-card panel">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <h2 className="heading-card">Lịch sử đánh giá ({reviewHistory.length})</h2>
                  <span className="badge badge--neutral">Lưu trong SQLite theo phiên</span>
                </div>

                {reviewHistory.length === 0 ? (
                  <p style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
                    Chưa có đánh giá nào được ghi nhận cho phiên này. Hãy gửi đánh giá đầu tiên ở
                    trên.
                  </p>
                ) : (
                  <div className="evidence-list">
                    {reviewHistory.map((item) => (
                      <article key={item.review_id} className="evidence-item">
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ fontSize: '13.5px' }}>{item.reviewer_name}</strong>
                            <span style={{ fontSize: '12px', color: 'var(--coral)' }}>
                              {item.mission_name}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {item.dropped_out && (
                              <span className="badge badge--rose">Bỏ cuộc giữa chừng</span>
                            )}
                            <span className="badge badge--amber mono">
                              {item.weighted_score.toFixed(1)}★
                            </span>
                          </div>
                        </div>
                        <div
                          className="mono"
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '12px',
                            fontSize: '11.5px',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <span>Deadline: {item.deadline_score}/5</span>
                          <span>Đóng góp: {item.contribution_score}/5</span>
                          <span>Giao tiếp: {item.communication_score}/5</span>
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
