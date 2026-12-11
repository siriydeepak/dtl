import {
  Bot,
  ChevronRight,
  Heart,
  Leaf,
  Plus,
  QrCode,
  Recycle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { ROUTE_META } from '../lib/constants';
import QrCodeSvg from '../components/QrCodeSvg';

const ROUTE_ICONS = {
  Repair: Wrench,
  Reuse: RefreshCw,
  Donate: Heart,
  Recycle: Recycle,
};

export default function HomePage({
  user,
  devices,
  handovers,
  onStartFlow,
  onOpenAi,
  onOpenQr,
  onGoTab,
}) {
  const totalKg = handovers.reduce((sum, h) => sum + Number(h.weight_kg || 0), 0).toFixed(1);
  const totalCo2 = handovers.reduce((sum, h) => sum + Number(h.co2_saved_kg || 0), 0).toFixed(1);
  const latestHandover = handovers[0];

  return (
    <div>
      <div className="row">
        <div>
          <span className="eyebrow">Your circular living companion</span>
          <h1>Hello{user?.name ? `, ${user.name.split(' ')[0]}` : ''}!</h1>
        </div>
        {user?.role && user.role !== 'user' && (
          <span className="pill dark">{user.role.toUpperCase()} Portal</span>
        )}
      </div>

      <section className="hero">
        <span className="eyebrow" style={{ color: '#cce2b8' }}>
          Saathi AI · Privacy Shield · Smart QR
        </span>
        <h2>
          Responsible disposal,
          <br />
          trusted end-to-end.
        </h2>
        <p>Protect personal data, pick verified partners, and track every device with QR transparency.</p>
        <div className="row-wrap">
          <button className="hero-cta" onClick={() => onStartFlow()}>
            Dispose a device →
          </button>
          <button
            className="secondary sm"
            style={{ background: '#ffffff22', color: '#fff', borderColor: '#ffffff44' }}
            onClick={onOpenAi}
          >
            <Bot size={14} /> Ask Saathi AI
          </button>
        </div>
        <span className="leaf-bg">
          <Leaf size={98} strokeWidth={0.9} />
        </span>
      </section>

      {/* Core Innovation Strip */}
      <div className="chip-row">
        <button className="chip" onClick={onOpenAi}>
          <Bot size={13} /> Saathi AI Assistant
        </button>
        <button className="chip" onClick={() => onGoTab('shield')}>
          <ShieldCheck size={13} /> Privacy Shield
        </button>
        <button className="chip" onClick={() => onGoTab('activity', 'handovers')}>
          <QrCode size={13} /> Smart QR Tracker
        </button>
        <button className="chip" onClick={() => onGoTab('activity', 'partners')}>
          ✓ Verified Partners
        </button>
      </div>

      {latestHandover && (
        <div
          className="panel highlight row"
          onClick={() => onOpenQr(latestHandover)}
          style={{ cursor: 'pointer' }}
        >
          <div style={{ flexShrink: 0 }}>
            <QrCodeSvg
              value={JSON.stringify({
                app: 'E-Waste Saathi',
                trackingId: latestHandover.tracking_id,
              })}
              size={64}
              title={`QR ${latestHandover.tracking_id}`}
            />
          </div>
          <div style={{ flex: 1 }}>
            <div className="row">
              <span className="pill dark">{latestHandover.tracking_id}</span>
              <span className="pill">{latestHandover.status}</span>
            </div>
            <h3 style={{ margin: '6px 0 2px', fontSize: 14 }}>
              {latestHandover.route} · {latestHandover.brand_model || latestHandover.device_type}
            </h3>
            <small>Tap to view full 5-stage QR journey & wipe certificate →</small>
          </div>
        </div>
      )}

      <h2>Choose a responsible option</h2>
      <div className="grid-2">
        {Object.entries(ROUTE_META).map(([route, meta]) => {
          const Icon = ROUTE_ICONS[route];
          return (
            <button
              key={route}
              className={`tile ${meta.className}`}
              onClick={() => onStartFlow({ route })}
            >
              <span className="tile-icon">
                <Icon size={20} strokeWidth={1.85} />
              </span>
              <ChevronRight size={19} className="tile-chevron" />
              <div>
                <div className="tile-title">{route}</div>
                <div className="tile-sub">{meta.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="panel shield-card row" onClick={() => onGoTab('shield')} style={{ cursor: 'pointer' }}>
        <div style={{ flex: 1 }}>
          <h3 style={{ marginBottom: 3 }}>
            <ShieldCheck size={16} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
            Saathi Privacy Shield
          </h3>
          <small>OS-specific wiping guides, Readiness Score & Privacy Control Centre.</small>
        </div>
        <button className="secondary sm" style={{ background: '#d3ec9e', color: '#133a28', border: 0 }}>
          Open →
        </button>
      </div>

      <div className="panel">
        <div className="row" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>Home E-Waste Inventory</h3>
          <button className="ghost sm" onClick={() => onGoTab('activity', 'inventory')}>
            <Plus size={14} /> Manage ({devices.length})
          </button>
        </div>
        {devices.length === 0 ? (
          <small>No saved devices yet. Add unused gadgets to get a Device QR ID and value estimate.</small>
        ) : (
          devices.slice(0, 2).map((d) => (
            <div
              key={d.id}
              className="row"
              style={{
                padding: '9px 0',
                borderTop: '1px solid #ecf2ec',
              }}
            >
              <div>
                <div style={{ fontWeight: 650, fontSize: 13.5 }}>
                  <Smartphone size={13} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                  {d.brand_model || d.device_type}{' '}
                  {d.device_qr_id && (
                    <button
                      type="button"
                      className="pill"
                      style={{ border: 0, cursor: 'pointer' }}
                      onClick={() => onOpenQr({ ...d, isDeviceQr: true })}
                    >
                      <QrCode size={10} /> {d.device_qr_id}
                    </button>
                  )}
                </div>
                <small>
                  {d.condition} · Est. ₹{d.estimated_value_min}–₹{d.estimated_value_max} · Best: {d.recommended_route}
                </small>
              </div>
              <button
                className="secondary sm"
                onClick={() =>
                  onStartFlow({
                    device_id: d.id,
                    device_type: d.device_type,
                    brand_model: d.brand_model,
                    condition: d.condition,
                    age_years: d.age_years,
                    route: d.recommended_route,
                  })
                }
              >
                Act →
              </button>
            </div>
          ))
        )}
      </div>

      <div className="panel" onClick={() => onGoTab('rewards')} style={{ cursor: 'pointer' }}>
        <div className="row" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>Your circular impact</h3>
          <span className="link-inline">Badges & Rewards →</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <div className="stat-box">
            <b>{handovers.length}</b>
            <small>Actions</small>
          </div>
          <div className="stat-box">
            <b>{user?.eco_points ?? 0}</b>
            <small>Eco points</small>
          </div>
          <div className="stat-box">
            <b>{totalKg} kg</b>
            <small>{totalCo2} kg CO₂</small>
          </div>
        </div>
      </div>
    </div>
  );
}
