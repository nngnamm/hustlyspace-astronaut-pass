import {
  AlertTriangle,
  Flame,
  Globe2,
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
        setErrorMsg(err instanceof Error ? err.message : 'Không thể tải dữ liệu BTC Radar.');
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
          <div className="card-top-row" style={{ alignItems: 'center', marginBottom: '8px' }}>
            <span className="eyebrow">
              <span className="eyebrow__dot" />
              Trạm Điều Phối BTC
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
          <h1 className="display-page">
            Toàn cảnh <span className="text-coral">hạm đội</span>
          </h1>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          {loading && !data ? (
            <div className="surface-card empty-state">
              <Loader2 size={26} className="spin text-coral" aria-hidden="true" />
              <p style={{ color: 'var(--text-secondary)' }}>Đang tải dữ liệu...</p>
            </div>
          ) : errorMsg ? (
            <div className="error-box" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            </div>
          ) : data ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* 4 Clean KPI Cards */}
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="card-top-row" style={{ alignItems: 'center' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Nhiệm vụ
                    </span>
                    <Globe2 size={16} style={{ color: 'var(--cyan)' }} aria-hidden="true" />
                  </div>
                  <div className="stat-num">{data.total_missions}</div>
                  <span className="stat-card__label">Cuộc thi đang mở</span>
                </div>

                <div className="stat-card">
                  <div className="card-top-row" style={{ alignItems: 'center' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Phi thuyền
                    </span>
                    <Rocket size={16} className="text-coral" aria-hidden="true" />
                  </div>
                  <div className="stat-num">{data.total_ships}</div>
                  <span className="stat-card__label">{data.total_open_seats} ghế trống</span>
                </div>

                <div className="stat-card">
                  <div className="card-top-row" style={{ alignItems: 'center' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--emerald)' }}>
                      Sắp cất cánh
                    </span>
                    <Flame size={16} style={{ color: 'var(--emerald)' }} aria-hidden="true" />
                  </div>
                  <div className="stat-num" style={{ color: 'var(--emerald)' }}>
                    {data.launch_ready_ships_count}
                  </div>
                  <span className="stat-card__label">Thiếu 1 ghế cuối</span>
                </div>

                <div className="stat-card">
                  <div className="card-top-row" style={{ alignItems: 'center' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--amber)' }}>
                      Thiếu nhất
                    </span>
                    <AlertTriangle size={16} style={{ color: 'var(--amber)' }} aria-hidden="true" />
                  </div>
                  <div className="stat-num" style={{ color: 'var(--amber)' }}>
                    {data.bottleneck_role}
                  </div>
                  <span className="stat-card__label">Ưu tiên tuyển bổ sung</span>
                </div>
              </div>

              {/* Concise Action Strip */}
              <div
                className="surface-card"
                style={{
                  padding: '18px 22px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', maxWidth: '780px' }}>
                  <Sparkles size={17} style={{ color: 'var(--buddy-bright)', flexShrink: 0 }} aria-hidden="true" />
                  <p style={{ fontSize: '14px', fontWeight: 600, lineHeight: 1.5 }}>
                    {data.recommended_organizer_action}
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn--white btn--sm"
                  onClick={() => onNavigate('onboarding')}
                >
                  Thêm thí sinh
                </button>
              </div>

              {/* Role Demand vs Supply Chart */}
              <section className="surface-card panel">
                <div className="card-top-row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Radar size={18} className="text-coral" aria-hidden="true" />
                    <h2 className="heading-card">Cung – cầu theo vai trò</h2>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--coral)',
                        }}
                      />
                      Ghế trống
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--emerald)',
                        }}
                      />
                      Đã tham gia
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
                          <div className="tag-row">
                            <span className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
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
                            <span>Đã tham gia</span>
                            <div className="bar-track">
                              <div
                                className="bar-fill--supply"
                                style={{
                                  width: `${item.onboarded_astronauts_count > 0 ? Math.max(4, supplyPct) : 0}%`,
                                }}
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
                <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
                  <h2 className="heading-card">
                    Phi thuyền thiếu 1 ghế ({data.launch_ready_ships.length})
                  </h2>
                </div>

                <div className="fleet-table-wrap">
                  <table className="fleet-table">
                    <thead>
                      <tr>
                        <th>Phi thuyền</th>
                        <th>Nhiệm vụ</th>
                        <th>Ghế còn thiếu</th>
                        <th style={{ textAlign: 'right' }}>Uy tín</th>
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
                              {ship.missing_role}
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
