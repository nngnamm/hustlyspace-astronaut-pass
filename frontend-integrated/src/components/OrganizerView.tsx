import {
  AlertTriangle,
  Flame,
  Globe2,
  Info,
  Loader2,
  Radar,
  RefreshCw,
  Rocket,
  Sparkles,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, getOrganizerFleetRadar } from '../api/client';
import {
  type FlowId,
  offlineGetOrganizerFleetRadar,
  ROLE_META,
  SCARCITY_META,
} from '../data/mockData';
import type { OrganizerFleetRadarResponse } from '../types/api';

interface OrganizerViewProps {
  onOfflineActivated: () => void;
  onNavigate: (flow: FlowId) => void;
}

export function OrganizerView({ onOfflineActivated, onNavigate }: OrganizerViewProps) {
  const [data, setData] = useState<OrganizerFleetRadarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await getOrganizerFleetRadar();
      setData(response);
    } catch (err) {
      if (err instanceof ApiError && err.isNetworkError) {
        onOfflineActivated();
        setData(offlineGetOrganizerFleetRadar());
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Không thể tải dữ liệu Trạm Điều Phối BTC.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [onOfflineActivated]);

  useEffect(() => {
    void loadRadar();
  }, [loadRadar]);

  const maxBarValue = data
    ? Math.max(
        1,
        ...data.role_demand.flatMap((item) => [
          item.open_seats_count,
          item.onboarded_astronauts_count,
        ])
      )
    : 1;

  return (
    <div>
      <section className="page-opener">
        <div className="container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              marginBottom: '10px',
            }}
          >
            <span className="eyebrow">
              <span className="eyebrow__dot" />
              Trạm Điều Phối BTC · Organizer Fleet Radar (0 LLM Tokens)
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="badge badge--neutral">
                <Info size={12} aria-hidden="true" />
                Dữ liệu Đội &amp; Cuộc thi mô phỏng (Synthetic Pool)
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={loading}
                onClick={() => void loadRadar()}
              >
                <RefreshCw size={13} className={loading ? 'spin' : ''} aria-hidden="true" />
                Làm mới
              </button>
            </div>
          </div>

          <div className="page-opener__grid">
            <h1 className="display-page">
              Giám sát cung–cầu &amp; <span className="text-coral">điểm nghẽn hạm đội</span>
            </h1>
            <p className="page-opener__lede">
              Giúp Ban Tổ Chức biết chính xác vai trò nào đang khan hiếm nhất và những Phi thuyền
              nào chỉ còn thiếu đúng 1 ghế để sẵn sàng thi đấu.
            </p>
          </div>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          {loading && !data ? (
            <div className="surface-card empty-state">
              <Loader2 size={28} className="spin text-coral" aria-hidden="true" />
              <p style={{ color: 'var(--text-secondary)' }}>
                Đang tải dữ liệu Trạm Điều Phối BTC…
              </p>
            </div>
          ) : errorMsg ? (
            <div className="error-box" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            </div>
          ) : data ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {/* 4 KPI Cards */}
              <div className="stats-grid">
                <div className="stat-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: 'var(--text-secondary)',
                      fontSize: '12.5px',
                      fontWeight: 600,
                    }}
                  >
                    <span>Tổng Nhiệm vụ</span>
                    <Globe2 size={16} style={{ color: 'var(--cyan)' }} aria-hidden="true" />
                  </div>
                  <div className="stat-num">{data.total_missions}</div>
                  <span className="stat-card__label">Hành tinh cuộc thi đang mở</span>
                </div>

                <div className="stat-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: 'var(--text-secondary)',
                      fontSize: '12.5px',
                      fontWeight: 600,
                    }}
                  >
                    <span>Tổng Phi thuyền</span>
                    <Rocket size={16} className="text-coral" aria-hidden="true" />
                  </div>
                  <div className="stat-num">{data.total_ships}</div>
                  <span className="stat-card__label">Tổng cộng {data.total_open_seats} ghế trống</span>
                </div>

                <div className="stat-card" style={{ borderColor: 'var(--emerald-border)' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: 'var(--emerald)',
                      fontSize: '12.5px',
                      fontWeight: 600,
                    }}
                  >
                    <span>Phi thuyền sắp cất cánh</span>
                    <Flame size={16} aria-hidden="true" />
                  </div>
                  <div className="stat-num" style={{ color: 'var(--emerald)' }}>
                    {data.launch_ready_ships_count}
                  </div>
                  <span className="stat-card__label">Chỉ còn thiếu đúng 1 ghế cuối</span>
                </div>

                <div className="stat-card" style={{ borderColor: 'var(--rose-border)' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: 'var(--rose)',
                      fontSize: '12.5px',
                      fontWeight: 600,
                    }}
                  >
                    <span>Vai trò khan hiếm nhất</span>
                    <AlertTriangle size={16} style={{ color: 'var(--amber)' }} aria-hidden="true" />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="stat-num" style={{ color: 'var(--amber)' }}>
                      {data.bottleneck_role}
                    </span>
                    <span className="badge badge--rose">Bottleneck</span>
                  </div>
                  <span className="stat-card__label">Ưu tiên truyền thông tuyển bổ sung</span>
                </div>
              </div>

              {/* Recommended Organizer Action Highlight Card */}
              <div
                className="surface-card"
                style={{
                  padding: '20px 22px',
                  borderColor: 'var(--buddy-border)',
                  background:
                    'linear-gradient(125deg, rgba(139, 92, 246, 0.12) 0%, rgba(22, 23, 27, 0.96) 65%)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', maxWidth: '780px' }}>
                  <Sparkles
                    size={20}
                    style={{ color: 'var(--buddy-bright)', marginTop: '2px', flexShrink: 0 }}
                    aria-hidden="true"
                  />
                  <div>
                    <div
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        color: 'var(--buddy-bright)',
                      }}
                    >
                      Khuyến nghị hành động từ Hustly Buddy
                    </div>
                    <p style={{ fontSize: '15px', fontWeight: 600, marginTop: '4px', lineHeight: 1.5 }}>
                      {data.recommended_organizer_action}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn--white btn--sm"
                  onClick={() => onNavigate('onboarding')}
                >
                  Mô phỏng thêm thí sinh
                </button>
              </div>

              {/* Pure-CSS Horizontal Role Demand vs Supply Bars */}
              <section className="surface-card panel">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Radar size={18} className="text-coral" aria-hidden="true" />
                    <h2 className="heading-card">
                      Cầu ghế trống vs Nguồn cung Phi hành gia theo vai trò
                    </h2>
                  </div>
                  <div style={{ display: 'flex', gap: '14px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--coral)',
                        }}
                      />
                      Ghế trống cần tuyển
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--emerald)',
                        }}
                      />
                      Đã onboard
                    </span>
                  </div>
                </div>

                <div className="demand-bars">
                  {data.role_demand.map((item) => {
                    const scarcity = SCARCITY_META[item.scarcity_level];
                    const demandPct = Math.round((item.open_seats_count / maxBarValue) * 100);
                    const supplyPct = Math.round(
                      (item.onboarded_astronauts_count / maxBarValue) * 100
                    );
                    return (
                      <div key={item.role} className="demand-row">
                        <div className="demand-row__head">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span className={`role-pill ${ROLE_META[item.role].toneClass}`}>
                              {item.role}
                            </span>
                            <span style={{ fontSize: '13px', fontWeight: 600 }}>
                              {ROLE_META[item.role].label}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                              Thiếu ròng:{' '}
                              <strong
                                style={{
                                  color: item.net_gap > 0 ? 'var(--amber)' : 'var(--emerald)',
                                }}
                              >
                                {item.net_gap > 0 ? `+${item.net_gap}` : item.net_gap}
                              </strong>
                            </span>
                            <span className={`badge ${scarcity.badgeClass}`}>{scarcity.label}</span>
                          </div>
                        </div>

                        <div className="bar-pair">
                          <div className="bar-line">
                            <span>Ghế trống</span>
                            <div className="bar-track">
                              <div
                                className="bar-fill--demand"
                                style={{ width: `${Math.max(4, demandPct)}%` }}
                              />
                            </div>
                            <span className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                              {item.open_seats_count}
                            </span>
                          </div>
                          <div className="bar-line">
                            <span>Đã onboard</span>
                            <div className="bar-track">
                              <div
                                className="bar-fill--supply"
                                style={{ width: `${item.onboarded_astronauts_count > 0 ? Math.max(4, supplyPct) : 0}%` }}
                              />
                            </div>
                            <span className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                              {item.onboarded_astronauts_count}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Launch-Ready Ships Table */}
              <section className="surface-card" style={{ overflow: 'hidden' }}>
                <div
                  style={{
                    padding: '18px 22px',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <div>
                    <h2 className="heading-card">
                      Phi thuyền chỉ còn thiếu 1 ghế để cất cánh ({data.launch_ready_ships.length})
                    </h2>
                    <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Ưu tiên điều phối ứng viên đơn lẻ vào các đội này để tối đa hóa số đội hoàn
                      chỉnh
                    </p>
                  </div>
                </div>

                <div className="fleet-table-wrap">
                  <table className="fleet-table">
                    <thead>
                      <tr>
                        <th>Phi thuyền</th>
                        <th>Hành tinh / Nhiệm vụ</th>
                        <th>Ghế cuối còn thiếu</th>
                        <th style={{ textAlign: 'right' }}>Uy tín đội</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.launch_ready_ships.map((ship) => (
                        <tr key={ship.crew_id}>
                          <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                            {ship.ship_name}
                          </td>
                          <td>{ship.mission_name}</td>
                          <td>
                            <span className={`role-pill ${ROLE_META[ship.missing_role].toneClass}`}>
                              Thiếu 1 {ship.missing_role}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <span
                              className="mono"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                color: 'var(--amber)',
                                fontWeight: 700,
                              }}
                            >
                              <Star size={13} fill="currentColor" aria-hidden="true" />
                              {ship.avg_crew_trust.toFixed(1)}★
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
