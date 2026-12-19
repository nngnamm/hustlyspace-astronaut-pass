import { Orbit } from 'lucide-react';
import type { FlowId } from '../data/mockData';

interface FooterProps {
  onNavigate: (flow: FlowId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <span className="brand__mark" aria-hidden="true">
              <Orbit size={15} />
            </span>
            <span className="brand__name">Hustlyspace</span>
            <span style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginLeft: '6px' }}>
              © 2026
            </span>
          </div>

          <nav
            aria-label="Liên kết chân trang"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '18px',
              fontSize: '13px',
              color: 'var(--text-secondary)',
            }}
          >
            <button type="button" onClick={() => onNavigate('onboarding')}>
              Nạp CV
            </button>
            <button type="button" onClick={() => onNavigate('pass')}>
              Astronaut Pass
            </button>
            <button type="button" onClick={() => onNavigate('match')}>
              Ghép đội
            </button>
            <button type="button" onClick={() => onNavigate('review')}>
              Đánh giá
            </button>
            <button type="button" onClick={() => onNavigate('organizer')}>
              BTC Radar
            </button>
          </nav>
        </div>
      </div>
    </footer>
  );
}
