import {
  ArrowRight,
  Compass,
  Radar,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { FlowId } from '../data/mockData';
import type { AstronautPass, HealthResponse } from '../types/api';

interface LandingViewProps {
  astronaut: AstronautPass | null;
  health: HealthResponse | null;
  isOfflineMock: boolean;
  onNavigate: (flow: FlowId) => void;
}

const FLOW_STEPS: {
  id: FlowId;
  num: string;
  title: string;
  desc: string;
  icon: 'sparkle' | 'compass' | 'users' | 'shield';
}[] = [
  {
    id: 'onboarding',
    num: '01',
    title: 'Nạp CV',
    desc: 'Tải PDF hoặc chọn CV mẫu trong 1 bước.',
    icon: 'sparkle',
  },
  {
    id: 'pass',
    num: '02',
    title: 'Astronaut Pass',
    desc: 'Radar 4 trục kỹ năng & huy hiệu uy tín.',
    icon: 'compass',
  },
  {
    id: 'match',
    num: '03',
    title: 'Ghép đội & Nhiệm vụ',
    desc: 'Gợi ý Phi thuyền còn thiếu đúng vai trò.',
    icon: 'users',
  },
  {
    id: 'review',
    num: '04',
    title: 'Đánh giá đồng đội',
    desc: 'Chấm điểm minh bạch, hạn chế bỏ cuộc.',
    icon: 'shield',
  },
];

export function LandingView({
  astronaut,
  health,
  isOfflineMock,
  onNavigate,
}: LandingViewProps) {
  const isLive = Boolean(health && health.status === 'ok' && !isOfflineMock);

  return (
    <div>
      {/* Clean Cosmic Hero */}
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__copy">
            <span className="badge badge--buddy" style={{ width: 'fit-content' }}>
              <Sparkles size={12} aria-hidden="true" />
              Hustlyspace · Hustly Buddy
            </span>

            <h1 className="display-hero">
              Nạp CV. Ghép đúng <span className="text-coral">Phi thuyền</span>.
            </h1>

            <p className="hero__subtitle">
              Tạo Astronaut Pass từ CV và ghép đội theo kỹ năng thực.
            </p>

            <div className="hero__actions">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => onNavigate('onboarding')}
              >
                Tạo Astronaut Pass
                <ArrowRight size={17} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="btn btn--ghost btn--lg"
                onClick={() => onNavigate('organizer')}
              >
                <Radar size={16} aria-hidden="true" />
                BTC Radar
              </button>

              {astronaut && (
                <button
                  type="button"
                  className="btn btn--white btn--lg"
                  onClick={() => onNavigate('match')}
                >
                  Vào Ghép đội ({astronaut.primary_role})
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Compact Station Snapshot */}
          <aside className="telemetry-card" aria-label="Trạng thái trạm">
            <div className="telemetry-card__top">
              <span className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                MISSION RADAR
              </span>
              <span className={`badge ${isLive ? 'badge--emerald' : 'badge--amber'}`}>
                {isLive ? 'API Live' : 'Offline Mock'}
              </span>
            </div>

            <div className="telemetry-card__rows">
              <div className="telemetry-row">
                <span className="telemetry-row__label">Astronaut Pass</span>
                <span className="telemetry-row__val">Radar 4 trục</span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-row__label">Team Pool</span>
                <span className="telemetry-row__val" style={{ color: 'var(--emerald)' }}>
                  Ghép đúng ghế trống
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-row__label">Phiên hiện tại</span>
                <span className="telemetry-row__val">
                  {astronaut
                    ? `${astronaut.display_name} · ${astronaut.trust.effective_rating.toFixed(1)}★`
                    : 'Chưa tạo Pass'}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Clean 4-Step Flow Strip */}
      <section className="band band--subtle">
        <div className="container">
          <div className="landing-steps">
            {FLOW_STEPS.map((step) => (
              <button
                key={step.id}
                type="button"
                className="surface-card surface-card--interactive landing-step"
                onClick={() => onNavigate(step.id)}
              >
                <div className="card-top-row" style={{ alignItems: 'center', width: '100%' }}>
                  <span className="mono text-coral" style={{ fontSize: '12px', fontWeight: 700 }}>
                    {step.num}
                  </span>
                  {step.icon === 'sparkle' && <Sparkles size={16} className="text-coral" aria-hidden="true" />}
                  {step.icon === 'compass' && <Compass size={16} style={{ color: 'var(--cyan)' }} aria-hidden="true" />}
                  {step.icon === 'users' && <Users size={16} style={{ color: 'var(--emerald)' }} aria-hidden="true" />}
                  {step.icon === 'shield' && <ShieldCheck size={16} style={{ color: 'var(--amber)' }} aria-hidden="true" />}
                </div>
                <h2 className="heading-card" style={{ fontSize: '16px' }}>
                  {step.title}
                </h2>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {step.desc}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
