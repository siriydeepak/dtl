import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookmarkPlus,
  CheckCircle2,
  QrCode,
  Search,
  Smartphone,
  Star,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { CONDITIONS, DEVICE_TYPES, HANDOVER_STAGES } from '../lib/constants';
import PartnerDetailModal from '../components/PartnerDetailModal';
import QrCodeSvg from '../components/QrCodeSvg';

export default function ActivityPage({
  user,
  location,
  subTab,
  onChangeSubTab,
  handovers,
  devices,
  swaps,
  onOpenQr,
  onStartFlow,
  onRefresh,
  onRequireAuth,
  onToast,
}) {
  const [routeFilter, setRouteFilter] = useState('All');
  const [trackInput, setTrackInput] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState('');

  // Partners directory state
  const [partners, setPartners] = useState([]);
  const [partnerRoute, setPartnerRoute] = useState('');
  const [partnerDevice, setPartnerDevice] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [partnerSearch, setPartnerSearch] = useState('');
  const [selectedPartner, setSelectedPartner] = useState(null);

  const [showAddDevice, setShowAddDevice] = useState(false);
  const [showAddSwap, setShowAddSwap] = useState(false);

  const [devForm, setDevForm] = useState({
    device_type: 'Smartphone',
    brand_model: '',
    condition: 'Working',
    age_years: 2,
  });

  const [swapForm, setSwapForm] = useState({
    device_type: 'Laptop',
    brand_model: '',
    condition: 'Working',
    description: '',
  });

  useEffect(() => {
    if (subTab !== 'partners') return;
    api
      .getProviders({
        route: partnerRoute,
        locality: location,
        deviceType: partnerDevice,
        verifiedOnly,
        search: partnerSearch,
      })
      .then((res) => setPartners(res.providers || []))
      .catch(() => setPartners([]));
  }, [subTab, partnerRoute, partnerDevice, verifiedOnly, partnerSearch, location]);

  async function handleTrackLookup(e) {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    if (!trackInput.trim()) return;
    try {
      const res = await api.trackById(trackInput.trim());
      setLookupResult(res.tracking);
    } catch (err) {
      setLookupError(err.message);
    }
  }

  const filteredHandovers =
    routeFilter === 'All'
      ? handovers
      : handovers.filter((h) => h.route === routeFilter);

  async function handleAddDevice(e) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    try {
      const res = await api.addDevice(devForm);
      setShowAddDevice(false);
      setDevForm({ device_type: 'Smartphone', brand_model: '', condition: 'Working', age_years: 2 });
      onToast(`Saved! Device QR ID: ${res.device.device_qr_id}`);
      onRefresh();
    } catch (err) {
      onToast(err.message);
    }
  }

  async function handleDeleteDevice(id) {
    try {
      await api.deleteDevice(id);
      onToast('Removed from inventory.');
      onRefresh();
    } catch (err) {
      onToast(err.message);
    }
  }

  async function handleAddSwap(e) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    try {
      await api.createSwap({ ...swapForm, locality: user.location });
      setShowAddSwap(false);
      setSwapForm({ device_type: 'Laptop', brand_model: '', condition: 'Working', description: '' });
      onToast('Posted to Community Gadget Swap!');
      onRefresh();
    } catch (err) {
      onToast(err.message);
    }
  }

  async function handleClaimSwap(id) {
    if (!user) return onRequireAuth();
    try {
      await api.claimSwap(id);
      onToast('Swap request sent!');
      onRefresh();
    } catch (err) {
      onToast(err.message);
    }
  }

  return (
    <div>
      <h2>Track & Network</h2>
      <p className="muted">Smart QR tracking, verified partners, community swap & inventory.</p>

      <div className="chip-row" style={{ marginTop: 10 }}>
        <button
          className={`chip ${subTab === 'handovers' ? 'active' : ''}`}
          onClick={() => onChangeSubTab('handovers')}
        >
          QR Tracking ({handovers.length})
        </button>
        <button
          className={`chip ${subTab === 'partners' ? 'active' : ''}`}
          onClick={() => onChangeSubTab('partners')}
        >
          Verified Partners
        </button>
        <button
          className={`chip ${subTab === 'swaps' ? 'active' : ''}`}
          onClick={() => onChangeSubTab('swaps')}
        >
          Community Swap ({swaps.length})
        </button>
        <button
          className={`chip ${subTab === 'inventory' ? 'active' : ''}`}
          onClick={() => onChangeSubTab('inventory')}
        >
          Inventory ({devices.length})
        </button>
      </div>

      {subTab === 'handovers' && (
        <div>
          <form className="panel" onSubmit={handleTrackLookup}>
            <label className="field-label">Track any device by QR Tracking ID</label>
            <div className="row" style={{ gap: 8 }}>
              <input
                value={trackInput}
                onChange={(e) => setTrackInput(e.target.value)}
                placeholder="e.g. EWS-2026-7319"
                style={{ margin: 0, flex: 1 }}
              />
              <button type="submit" className="sm">
                <Search size={14} /> Track
              </button>
            </div>
            {lookupError && <small style={{ color: '#8b261d', display: 'block', marginTop: 6 }}>{lookupError}</small>}
            {lookupResult && (
              <div className="panel highlight" style={{ marginBottom: 0, marginTop: 10 }}>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <QrCodeSvg
                    value={JSON.stringify({
                      app: 'E-Waste Saathi',
                      trackingId: lookupResult.tracking_id,
                    })}
                    size={84}
                    title={`QR ${lookupResult.tracking_id}`}
                  />
                  <div style={{ flex: 1 }}>
                    <div className="row">
                      <span className="pill dark">{lookupResult.tracking_id}</span>
                      <span className="pill">{lookupResult.status}</span>
                    </div>
                    <small style={{ display: 'block', marginTop: 6 }}>
                      {lookupResult.route} · {lookupResult.device_type} → <b>{lookupResult.provider_name}</b>
                    </small>
                    {lookupResult.partner_received_at && (
                      <small style={{ display: 'block', marginTop: 3 }}>
                        ✓ Received: {lookupResult.partner_received_at}
                      </small>
                    )}
                    {lookupResult.wipe_certificate_id && (
                      <small style={{ display: 'block', marginTop: 3 }}>
                        ✓ Wipe Cert: <b>{lookupResult.wipe_certificate_id}</b>
                      </small>
                    )}
                  </div>
                </div>
                <div className="timeline-5" style={{ marginBottom: 4 }}>
                  {HANDOVER_STAGES.map((stage, idx) => {
                    const activeIdx = Math.max(0, HANDOVER_STAGES.indexOf(lookupResult.status));
                    return (
                      <div key={stage} className={`timeline-step ${idx <= activeIdx ? 'done' : ''}`}>
                        <div className="timeline-dot">{idx < activeIdx ? '✓' : idx + 1}</div>
                        {stage}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </form>

          <div className="chip-row">
            {['All', 'Repair', 'Reuse', 'Donate', 'Recycle'].map((r) => (
              <button
                key={r}
                className={`chip ${routeFilter === r ? 'active' : ''}`}
                onClick={() => setRouteFilter(r)}
              >
                {r}
              </button>
            ))}
          </div>

          {filteredHandovers.length === 0 ? (
            <div className="panel" style={{ textAlign: 'center' }}>
              <p className="muted">No handovers logged yet.</p>
              <button className="full" onClick={() => onStartFlow()}>
                Start a disposal plan →
              </button>
            </div>
          ) : (
            filteredHandovers.map((h) => {
              const stageIdx = Math.max(0, HANDOVER_STAGES.indexOf(h.status));
              return (
                <div
                  key={h.id}
                  className="panel"
                  style={{ cursor: 'pointer' }}
                  onClick={() => onOpenQr(h)}
                >
                  <div className="row" style={{ alignItems: 'flex-start' }}>
                    <div style={{ flexShrink: 0 }}>
                      <QrCodeSvg
                        value={JSON.stringify({
                          app: 'E-Waste Saathi',
                          trackingId: h.tracking_id,
                        })}
                        size={62}
                        title={`QR ${h.tracking_id}`}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="row">
                        <span className="pill dark">{h.tracking_id}</span>
                        <span className={`pill ${h.status === 'Completed' ? '' : 'amber'}`}>
                          {h.status} ({stageIdx + 1}/5)
                        </span>
                      </div>
                      <h3 style={{ marginTop: 6, marginBottom: 3 }}>
                        {h.route} · {h.brand_model || h.device_type}
                      </h3>
                      <p className="muted" style={{ marginBottom: 5 }}>
                        {h.provider_name} · {h.handover_mode}
                      </p>
                    </div>
                  </div>
                  <div className="row-wrap" style={{ margin: '6px 0' }}>
                    {h.erasure_verified && (
                      <span className="pill">✓ Wipe Cert {h.wipe_certificate_id}</span>
                    )}
                    {h.donation_receipt_id && (
                      <span className="pill blue">Receipt {h.donation_receipt_id}</span>
                    )}
                  </div>
                  <div className="row">
                    <small>{h.scheduled_date} · +{h.points_awarded} pts</small>
                    <span className="link-inline">
                      <QrCode size={14} /> Open Full QR Journey
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'partners' && (
        <div>
          <div className="chip-row">
            {[
              ['', 'All Partners'],
              ['Repair', 'Repair'],
              ['Donate', 'NGOs (Donate)'],
              ['Recycle', 'Recyclers & Bins'],
            ].map(([val, label]) => (
              <button
                key={label}
                className={`chip ${partnerRoute === val ? 'active' : ''}`}
                onClick={() => setPartnerRoute(val)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <input
              value={partnerSearch}
              onChange={(e) => setPartnerSearch(e.target.value)}
              placeholder="Search partner, locality..."
              style={{ margin: 0, flex: 1 }}
            />
            <select
              value={partnerDevice}
              onChange={(e) => setPartnerDevice(e.target.value)}
              style={{ margin: 0, width: 132 }}
            >
              <option value="">All devices</option>
              {DEVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="row" style={{ marginBottom: 10 }}>
            <small>Showing {partners.length} partners · Verified listed first</small>
            <button
              type="button"
              className={`chip ${verifiedOnly ? 'active' : ''}`}
              onClick={() => setVerifiedOnly((v) => !v)}
            >
              Verified only
            </button>
          </div>

          {partners.map((p) => (
            <div
              key={p.id}
              className="panel"
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedPartner(p)}
            >
              <div className="row">
                <strong>{p.name}</strong>
                <span className="pill">
                  <Star size={11} /> {p.rating} ({p.review_count || 0})
                </span>
              </div>
              <div className="row-wrap" style={{ margin: '6px 0' }}>
                <span className={`pill ${p.verified ? '' : 'red'}`}>
                  {p.verified ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                  {p.verification_badge || (p.verified ? 'Verified Partner' : 'Unverified Listing')}
                </span>
                <span className="pill dark">{p.route}</span>
                <span className="pill">{p.locality}</span>
              </div>
              <p className="muted" style={{ marginBottom: 4 }}>
                {p.address}
              </p>
              <small>Accepts: {p.accepted_devices} · Tap for reviews & feedback →</small>
            </div>
          ))}
        </div>
      )}

      {subTab === 'swaps' && (
        <div>
          <button
            className="secondary full"
            onClick={() => setShowAddSwap((v) => !v)}
            style={{ marginBottom: 10 }}
          >
            <ArrowLeftRight size={16} />
            {showAddSwap ? 'Cancel' : 'Post Device to Community Swap / Library'}
          </button>

          {showAddSwap && (
            <form className="panel" onSubmit={handleAddSwap}>
              <label className="field-label">Device category</label>
              <select
                value={swapForm.device_type}
                onChange={(e) => setSwapForm({ ...swapForm, device_type: e.target.value })}
              >
                {DEVICE_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <label className="field-label">Brand & model</label>
              <input
                required
                value={swapForm.brand_model}
                onChange={(e) => setSwapForm({ ...swapForm, brand_model: e.target.value })}
                placeholder="e.g. Raspberry Pi 4 / Study Monitor"
              />
              <label className="field-label">Notes for neighbours / students</label>
              <textarea
                rows={2}
                required
                value={swapForm.description}
                onChange={(e) => setSwapForm({ ...swapForm, description: e.target.value })}
                placeholder="Condition, what you'd like to swap or lend for..."
              />
              <button className="full" type="submit">
                Publish Listing
              </button>
            </form>
          )}

          {swaps.map((s) => (
            <div key={s.id} className="panel">
              <div className="row">
                <strong>{s.brand_model}</strong>
                <span className={`pill ${s.status === 'Available' ? '' : 'amber'}`}>
                  {s.status}
                </span>
              </div>
              <small style={{ display: 'block', margin: '4px 0' }}>
                Posted by {s.owner_name} · {s.locality}
              </small>
              <p className="muted" style={{ marginBottom: 8 }}>
                {s.description}
              </p>
              {s.status === 'Available' && (
                <button className="secondary sm" onClick={() => handleClaimSwap(s.id)}>
                  Request Swap / Borrow
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {subTab === 'inventory' && (
        <div>
          <button
            className="secondary full"
            onClick={() => setShowAddDevice((v) => !v)}
            style={{ marginBottom: 10 }}
          >
            <BookmarkPlus size={16} />
            {showAddDevice ? 'Cancel' : 'Register Unused Device (Get Device QR ID)'}
          </button>

          {showAddDevice && (
            <form className="panel" onSubmit={handleAddDevice}>
              <label className="field-label">Device type</label>
              <select
                value={devForm.device_type}
                onChange={(e) => setDevForm({ ...devForm, device_type: e.target.value })}
              >
                {DEVICE_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <label className="field-label">Brand & model</label>
              <input
                required
                value={devForm.brand_model}
                onChange={(e) => setDevForm({ ...devForm, brand_model: e.target.value })}
                placeholder="e.g. Samsung Galaxy M31"
              />
              <label className="field-label">Condition</label>
              <select
                value={devForm.condition}
                onChange={(e) => setDevForm({ ...devForm, condition: e.target.value })}
              >
                {CONDITIONS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button className="full" type="submit">
                Register to SQLite Inventory
              </button>
            </form>
          )}

          {devices.map((d) => (
            <div key={d.id} className="panel">
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div
                  style={{ flexShrink: 0, cursor: 'pointer' }}
                  onClick={() => onOpenQr({ ...d, isDeviceQr: true })}
                >
                  <QrCodeSvg
                    value={JSON.stringify({
                      app: 'E-Waste Saathi',
                      trackingId: d.device_qr_id || `DEV-${d.id}`,
                    })}
                    size={56}
                    title={`QR ${d.device_qr_id || d.id}`}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <div className="row">
                    <strong>
                      <Smartphone size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                      {d.brand_model || d.device_type}
                    </strong>
                    {d.device_qr_id && <span className="pill dark">{d.device_qr_id}</span>}
                  </div>
                  <p className="muted" style={{ margin: '5px 0 8px' }}>
                    {d.device_type} · {d.condition} · Est. ₹{d.estimated_value_min}–₹{d.estimated_value_max} · Best: {d.recommended_route}
                  </p>
                </div>
              </div>
              <div className="row">
                <div className="row-wrap">
                  <button
                    className="sm"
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
                    Dispose / Act →
                  </button>
                  <button
                    type="button"
                    className="secondary sm"
                    onClick={() => onOpenQr({ ...d, isDeviceQr: true })}
                  >
                    <QrCode size={13} /> Show QR
                  </button>
                </div>
                <button
                  className="ghost sm"
                  onClick={() => handleDeleteDevice(d.id)}
                  aria-label="Delete device"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedPartner && (
        <PartnerDetailModal
          partner={selectedPartner}
          user={user}
          onClose={() => setSelectedPartner(null)}
          onRequireAuth={onRequireAuth}
          onReviewed={(id, newRating) =>
            setPartners((prev) =>
              prev.map((p) =>
                p.id === id
                  ? { ...p, rating: newRating, review_count: (p.review_count || 0) + 1 }
                  : p
              )
            )
          }
          onToast={onToast}
        />
      )}
    </div>
  );
}
