import { ArrowRight, Menu, Orbit, Sparkles, Star, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { type FlowId, getInitials } from '../data/mockData';
import type { AstronautPass, HealthResponse } from '../types/api';

interface HeaderProps {
  activeFlow: FlowId;
  onNavigate: (flow: FlowId) => void;
  astronaut: AstronautPass | null;
  health: HealthResponse | null;
  isOfflineMock: boolean;
  onResetSession: () => void;
}

const NAV_ITEMS: { id: FlowId; label: string }[] = [
  { id: 'landing', label: 'Tổng quan' },
  { id: 'onboarding', label: 'Nạp CV' },
  { id: 'pass', label: 'Astronaut Pass' },
  { id: 'match', label: 'Ghép đội' },
  { id: 'review', label: 'Đánh giá' },
  { id: 'organizer', label: 'BTC Radar' },
];

export function Header({
  activeFlow,
  onNavigate,
  astronaut,
  health,
  isOfflineMock,
  onResetSession,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isLive = Boolean(health && health.status === 'ok' && !isOfflineMock);

  const handleGo = (flow: FlowId) => {
    onNavigate(flow);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          {/* Brand Lockup */}
          <button
            type="button"
            className="brand"
            onClick={() => handleGo('landing')}
            aria-label="Hustlyspace — Về trang chủ"
          >
            <span className="brand__mark" aria-hidden="true">
              <Orbit size={17} strokeWidth={2.2} />
            </span>
            <span className="brand__name">Hustlyspace</span>
            <span className="brand__tag">
              <Sparkles size={11} aria-hidden="true" />
              hustly buddy
            </span>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav className="site-nav" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="site-nav__link"
                aria-current={activeFlow === item.id ? 'page' : undefined}
                onClick={() => handleGo(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Status & Session Actions */}
          <div className="header-actions">
            <span
              className={`health-pill ${isLive ? 'health-pill--live' : 'health-pill--offline'}`}
              title={
                isLive && health
                  ? `Model: ${health.gemini_model} · DB: ${health.db_status}`
                  : 'Máy chủ API chưa kết nối — đang dùng dữ liệu mô phỏng offline'
              }
            >
              <span className="health-pill__dot" aria-hidden="true" />
              <span>{isLive ? 'API Live' : 'Offline Mock'}</span>
            </span>

            {astronaut ? (
              <>
                <button
                  type="button"
                  className="profile-pill"
                  onClick={() => handleGo('pass')}
                  aria-label={`Xem Astronaut Pass của ${astronaut.display_name}`}
                  title={`${astronaut.display_name} · ${astronaut.trust.effective_rating.toFixed(1)}★ · ${astronaut.primary_role}`}
                >
                  <span className="avatar avatar--coral" aria-hidden="true">
                    {getInitials(astronaut.display_name)}
                  </span>
                  <span className="profile-pill__meta">
                    <span className="profile-pill__name">
                      {astronaut.display_name.split(' ').slice(-2).join(' ')}
                    </span>
                    <span className="profile-pill__score">
                      {' · '}
                      {astronaut.trust.effective_rating.toFixed(1)}★
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className="btn btn--white btn--sm header-actions__cta"
                  onClick={onResetSession}
                >
                  <Upload size={13} aria-hidden="true" />
                  Tải CV mới
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--sm header-actions__cta"
                onClick={() => handleGo('onboarding')}
              >
                Tạo Pass
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              className="menu-toggle"
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu điều hướng'}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="mobile-menu" role="dialog" aria-label="Menu điều hướng">
          <div className="mobile-menu__links">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="mobile-menu__item"
                aria-current={activeFlow === item.id ? 'page' : undefined}
                onClick={() => handleGo(item.id)}
              >
                <span>{item.label}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ))}
          </div>

          {astronaut && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '16px',
                borderTop: '1px solid var(--border)',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '14px' }}>{astronaut.display_name}</div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  {astronaut.primary_role}
                </div>
              </div>
              <span className="badge badge--amber">
                <Star size={12} fill="currentColor" aria-hidden="true" />
                {astronaut.trust.effective_rating.toFixed(1)}★
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
