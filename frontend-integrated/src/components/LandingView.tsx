import {
  ArrowRight,
  Check,
  Compass,
  Radar,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { FLOW_PICKER_ITEMS, type FlowId } from '../data/mockData';
import type { AstronautPass, HealthResponse } from '../types/api';

interface LandingViewProps {
  astronaut: AstronautPass | null;
  health: HealthResponse | null;
  isOfflineMock: boolean;
  onNavigate: (flow: FlowId) => void;
}

export function LandingView({
  astronaut,
  health,
  isOfflineMock,
  onNavigate,
}: LandingViewProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const currentFlow = FLOW_PICKER_ITEMS[selectedIdx];
  const isLive = Boolean(health && health.status === 'ok' && !isOfflineMock);

  return (
    <div>
      {/* Native Hustlyspace Hero */}
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__copy">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="badge badge--buddy">
                <Sparkles size={12} aria-hidden="true" />
                HACK@HUSTLY 2026 — ENHANCE
              </span>
              <span className="badge badge--neutral">Native Hustlyspace Feature</span>
            </div>

            <h1 className="display-hero">
              Thay thế form nhập tay &amp; thẻ <span className="text-coral">“1 open”</span> mù mờ
              bằng Radar Ghép đội có bằng chứng
            </h1>

            <p className="hero__subtitle">
              Nâng cấp trực tiếp trải nghiệm <strong>Profile Strength</strong> và{' '}
              <strong>Team Pool</strong> trên Hustlyspace: tải 1 tệp CV PDF (hỗ trợ cả 2 cột Canva
              &amp; bản scan ảnh), AI trích xuất kỹ năng gắn trích dẫn nguyên văn, tự động xác thực
              link GitHub và ghép ngay vào Phi thuyền thiếu đúng vai trò của bạn.
            </p>

            <div className="hero__actions">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => onNavigate('onboarding')}
              >
                Khởi tạo Astronaut Pass
                <ArrowRight size={17} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="btn btn--ghost btn--lg"
                onClick={() => onNavigate('organizer')}
              >
                <Radar size={16} aria-hidden="true" />
                Xem Trạm Điều Phối BTC
              </button>

              {astronaut && (
                <button
                  type="button"
                  className="btn btn--white btn--lg"
                  onClick={() => onNavigate('match')}
                >
                  Vào Team Pool ({astronaut.primary_role})
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Live Station Card */}
          <aside className="telemetry-card" aria-label="Trạng thái hệ thống">
            <div className="telemetry-card__top">
              <span className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                HUSTLYSPACE // RADAR ENGINE
              </span>
              <span className={`badge ${isLive ? 'badge--emerald' : 'badge--amber'}`}>
                {isLive ? 'API Live' : 'Offline Mock'}
              </span>
            </div>

            <div className="telemetry-card__rows">
              <div className="telemetry-row">
                <span className="telemetry-row__label">AI Extractor Model</span>
                <span className="telemetry-row__val">
                  {health?.gemini_model ?? 'gemini-3.5-flash-lite'}
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-row__label">Xác thực chống giả mạo</span>
                <span className="telemetry-row__val" style={{ color: 'var(--emerald)' }}>
                  HTTP Live Check
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-row__label">Ghép đội &amp; lọc lại</span>
                <span className="telemetry-row__val" style={{ color: 'var(--coral)' }}>
                  0 token AI (Deterministic)
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-row__label">Phiên hiện tại</span>
                <span className="telemetry-row__val">
                  {astronaut
                    ? `${astronaut.display_name} · ${astronaut.trust.effective_rating.toFixed(1)}★`
                    : 'Chưa khởi tạo Pass'}
                </span>
              </div>
            </div>

            <div className="comparison-strip">
              <div className="comparison-item">
                <strong>Trước đây:</strong> Điền thủ công 12 mục, thẻ đội chỉ ghi “1 open” không rõ
                thiếu kỹ năng gì và không biết mức độ uy tín.
              </div>
              <div className="comparison-item" style={{ borderColor: 'var(--buddy-border)' }}>
                <strong style={{ color: 'var(--buddy-bright)' }}>Sau nâng cấp Hustly Buddy:</strong>{' '}
                1-Click CV PDF → Radar 4 trục có trích dẫn + Ghế trống bù trừ + Điểm uy tín Bayes.
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Band 2: Core Value Metrics */}
      <section className="band band--subtle">
        <div className="container">
          <div className="section-head reveal">
            <div>
              <span className="eyebrow" style={{ marginBottom: '10px' }}>
                <span className="eyebrow__dot" />
                Nâng cấp cốt lõi trên Hustlyspace
              </span>
              <h2 className="heading-section">
                Ghép đúng mảnh ghép còn thiếu, minh bạch ngay từ phút đầu
              </h2>
            </div>
            <p className="section-head__lede">
              Mọi điểm số đều giải thích được: trích dẫn nguyên văn từ CV, 2 mô hình MCDA / WSM
              minh bạch cho Đội thi (40/35/25) &amp; Cuộc thi (35/25/20/10/10) và làm mượt Bayes cho
              đánh giá đồng đội.
            </p>
          </div>

          <div className="stats-grid reveal">
            <div className="stat-card">
              <div className="stat-num text-coral">1-Click</div>
              <div className="stat-card__label">Tải CV PDF (2 cột Canva hoặc bản scan) để tạo Pass</div>
            </div>
            <div className="stat-card">
              <div className="stat-num">2 WSM</div>
              <div className="stat-card__label">Đội thi 40/35/25 · Cuộc thi 35S·25R·20E·10T·10C</div>
            </div>
            <div className="stat-card">
              <div className="stat-num">0 token</div>
              <div className="stat-card__label">Chi phí LLM khi đổi bộ lọc, vai trò hoặc xem BTC Radar</div>
            </div>
            <div className="stat-card">
              <div className="stat-num" style={{ color: 'var(--emerald)' }}>
                SHA-256
              </div>
              <div className="stat-card__label">Cache CV trùng lặp + xác thực HTTP chống link giả 404</div>
            </div>
          </div>

          <div className="pain-grid reveal">
            <article className="surface-card pain-card">
              <span className="pain-card__num">01 · EVIDENCE-BACKED CV</span>
              <h3 className="pain-card__title">Không suy diễn ảo giác</h3>
              <p className="pain-card__body">
                Mỗi kỹ năng trên 4 trục Dev / Data / BA / Design đều đi kèm Tier bằng chứng (1–4) và
                câu trích dẫn nguyên văn từ CV của sinh viên.
              </p>
            </article>

            <article className="surface-card pain-card">
              <span className="pain-card__num">02 · COMPLEMENTARY SEATS</span>
              <h3 className="pain-card__title">Bù trừ ghế trống &amp; đẩy đội cất cánh</h3>
              <p className="pain-card__body">
                Ưu tiên phi thuyền đang khuyết đúng vai trò của bạn và thưởng điểm cho các đội chỉ
                còn thiếu đúng 1 ghế cuối để sẵn sàng thi đấu.
              </p>
            </article>

            <article className="surface-card pain-card">
              <span className="pain-card__num">03 · BAYESIAN TRUST</span>
              <h3 className="pain-card__title">Công bằng cho tân binh, chặn bùng kèo</h3>
              <p className="pain-card__body">
                Điểm khởi đầu dựa trên xác thực thực tế (GitHub, LinkedIn, .edu) và làm mượt Bayes
                qua đánh giá ẩn danh hai chiều, bật cờ đỏ khi bỏ cuộc ≥ 2 lần.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Band 3: 4-Stage Interactive Flow Picker */}
      <section className="band">
        <div className="container">
          <div className="section-head reveal">
            <div>
              <span className="eyebrow" style={{ marginBottom: '10px' }}>
                <span className="eyebrow__dot" />
                Kiến trúc 4 chặng
              </span>
              <h2 className="heading-section">Khám phá từng luồng đã nối API thật</h2>
            </div>
            <p className="section-head__lede">
              Chọn từng chặng để xem cơ chế kỹ thuật và nhảy thẳng vào màn hình trải nghiệm tương
              tác.
            </p>
          </div>

          <div className="picker">
            <div className="picker__list" role="tablist" aria-label="Danh sách 4 chặng">
              {FLOW_PICKER_ITEMS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className="picker__row"
                  aria-pressed={idx === selectedIdx}
                  onClick={() => setSelectedIdx(idx)}
                >
                  <span className="picker__num">{item.num}</span>
                  <span className="picker__title">{item.title}</span>
                  <span className="picker__tag">{item.tag}</span>
                </button>
              ))}
            </div>

            <div key={currentFlow.id} className="picker__stage flow-stage-enter">
              <div className="picker__stage-head">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span className="badge badge--coral" style={{ width: 'fit-content' }}>
                    Chặng {currentFlow.num} · {currentFlow.tag}
                  </span>
                  <h3 className="heading-card" style={{ fontSize: '20px' }}>
                    {currentFlow.title}
                  </h3>
                </div>

                <div className="picker__fact">
                  <div className="picker__fact-val">{currentFlow.metricValue}</div>
                  <div className="picker__fact-label">{currentFlow.metricLabel}</div>
                </div>
              </div>

              <p style={{ color: 'var(--text-secondary)', fontSize: '14.5px' }}>
                {currentFlow.summary}
              </p>

              <ul className="picker__bullets">
                {currentFlow.bullets.map((bullet) => (
                  <li key={bullet} className="picker__bullet">
                    <Check size={15} aria-hidden="true" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <span className="mono" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  VERIFIED FASTAPI CONTRACT
                </span>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onNavigate(currentFlow.id)}
                >
                  {currentFlow.cta}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Band 4: Quick Entry Grid */}
      <section className="band band--subtle">
        <div className="container">
          <div
            className="reveal"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '14px',
            }}
          >
            <button
              type="button"
              className="surface-card surface-card--interactive pain-card"
              style={{ textAlign: 'left' }}
              onClick={() => onNavigate('onboarding')}
            >
              <Sparkles size={18} className="text-coral" aria-hidden="true" />
              <h3 className="pain-card__title">01 · Nạp CV PDF / Mẫu</h3>
              <p className="pain-card__body">
                Tải CV PDF thật hoặc chọn 1-Click CV mẫu dành cho Giám khảo.
              </p>
            </button>

            <button
              type="button"
              className="surface-card surface-card--interactive pain-card"
              style={{ textAlign: 'left' }}
              onClick={() => onNavigate('pass')}
            >
              <Compass size={18} className="text-coral" aria-hidden="true" />
              <h3 className="pain-card__title">02 · Astronaut Pass</h3>
              <p className="pain-card__body">
                Radar 4 trục SVG, trích dẫn bằng chứng CV &amp; xác thực link trực tiếp.
              </p>
            </button>

            <button
              type="button"
              className="surface-card surface-card--interactive pain-card"
              style={{ textAlign: 'left' }}
              onClick={() => onNavigate('match')}
            >
              <Users size={18} className="text-coral" aria-hidden="true" />
              <h3 className="pain-card__title">03 · Team Pool &amp; Radar</h3>
              <p className="pain-card__body">
                Xem Top 3 Phi thuyền bù trừ ghế trống &amp; Top 3 Cuộc thi phù hợp nhất.
              </p>
            </button>

            <button
              type="button"
              className="surface-card surface-card--interactive pain-card"
              style={{ textAlign: 'left' }}
              onClick={() => onNavigate('review')}
            >
              <ShieldCheck size={18} className="text-coral" aria-hidden="true" />
              <h3 className="pain-card__title">04 · Peer Review &amp; Trust</h3>
              <p className="pain-card__body">
                Mô phỏng đánh giá ẩn danh hai chiều &amp; cảnh báo đỏ chống bỏ cuộc.
              </p>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
