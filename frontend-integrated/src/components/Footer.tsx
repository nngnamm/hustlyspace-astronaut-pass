import { Orbit } from 'lucide-react';
import type { FlowId } from '../data/mockData';

interface FooterProps {
  onNavigate: (flow: FlowId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span className="brand__mark" aria-hidden="true">
                <Orbit size={16} />
              </span>
              <span className="brand__name">Hustlyspace</span>
              <span className="badge badge--buddy">ENHANCE 2026</span>
            </div>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '13.5px',
                marginTop: '12px',
                maxWidth: '360px',
              }}
            >
              Astronaut Pass &amp; Mission Radar — Nâng cấp luồng hồ sơ CV bằng AI có trích dẫn,
              ghép đội bù trừ ghế trống và Trạm Điều Phối BTC trực tiếp trên Hustlyspace.
            </p>
          </div>

          <div>
            <div className="footer-col__title">Luồng trải nghiệm</div>
            <ul className="footer-col__list">
              <li>
                <button type="button" onClick={() => onNavigate('onboarding')}>
                  01 · 1-Click AI Onboarding
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('pass')}>
                  02 · Astronaut Pass &amp; Radar
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('match')}>
                  03 · Team Pool &amp; Smart Match
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('review')}>
                  04 · Peer Review &amp; Trust Score
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="footer-col__title">Điều phối &amp; Minh bạch</div>
            <ul className="footer-col__list">
              <li>
                <button type="button" onClick={() => onNavigate('organizer')}>
                  Trạm Điều Phối BTC (Fleet Radar)
                </button>
              </li>
              <li>Dữ liệu Đội &amp; Cuộc thi mô phỏng (Synthetic Pool)</li>
              <li className="mono" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                HACK@HUSTLY 2026 · Built for Hustlyspace
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-fine">
          <span>© 2026 Hustlyspace · Astronaut Pass &amp; Mission Radar</span>
          <span className="mono">NATIVE DARK OBSIDIAN UI · VERIFIED FASTAPI INTEGRATION</span>
        </div>
      </div>
    </footer>
  );
}
