import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Camera,
  CheckCircle2,
  ExternalLink,
  Heart,
  Lock,
  MapPin,
  Recycle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
} from 'lucide-react';
import { api } from '../lib/api';
import QrCodeSvg from '../components/QrCodeSvg';
import {
  CONDITIONS,
  DEVICE_TYPES,
  OS_PRIVACY_GUIDES,
  ROUTE_META,
  mapsSearchUrl,
} from '../lib/constants';

const ROUTE_ICONS = {
  Repair: Wrench,
  Reuse: RefreshCw,
  Donate: Heart,
  Recycle: Recycle,
};

const METHODS_BY_ROUTE = {
  Repair: ['Verified Repair Shop', 'Doorstep Pickup & Return Repair'],
  Reuse: ['Smart Reuse at Home', 'Second-Hand Resale (Amazon / Flipkart)', 'Peer-to-Peer Community Swap'],
  Donate: ['Verified NGO / School Donation', 'Campus Maker Lab Component Reuse'],
  Recycle: ['Authorized E-Waste Recycler', 'Mobile E-Waste Collection Van', 'Smart Collection Box (QR Drop-off)'],
};

export default function DisposeFlowPage({
  user,
  location,
  initialDraft,
  devices,
  onRequireAuth,
  onCompleted,
  onDeviceSaved,
  onToast,
  onBackHome,
}) {
  const [step, setStep] = useState(1);
  const [deviceId, setDeviceId] = useState(initialDraft?.device_id || null);
  const [deviceType, setDeviceType] = useState(initialDraft?.device_type || 'Smartphone');
  const [brandModel, setBrandModel] = useState(initialDraft?.brand_model || '');
  const [condition, setCondition] = useState(initialDraft?.condition || 'Working');
  const [ageYears, setAgeYears] = useState(initialDraft?.age_years || 2);
  const [photoPreview, setPhotoPreview] = useState('');
  const [estimate, setEstimate] = useState(null);

  const [route, setRoute] = useState(initialDraft?.route || '');
  const [providers, setProviders] = useState([]);
  const [loadingProviders, setLoadingProviders] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [selectedProvider, setSelectedProvider] = useState(null);
  const [customProvider, setCustomProvider] = useState('');
  const [method, setMethod] = useState('');
  const [handoverMode, setHandoverMode] = useState('Pickup');
  const [scheduledDate, setScheduledDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );

  const [privacyOs, setPrivacyOs] = useState('Android');
  const [checks, setChecks] = useState([false, false, false, false]);
  const [shreddingRequested, setShreddingRequested] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedHandover, setConfirmedHandover] = useState(null);

  useEffect(() => {
    if (deviceType === 'Laptop' || deviceType === 'Desktop / monitor') setPrivacyOs('Laptop');
    else setPrivacyOs('Android');
  }, [deviceType]);

  useEffect(() => {
    let active = true;
    api
      .estimateDevice({ device_type: deviceType, condition, age_years: ageYears })
      .then((res) => {
        if (active) setEstimate(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [deviceType, condition, ageYears]);

  useEffect(() => {
    if (!route || step !== 3) return;
    setLoadingProviders(true);
    api
      .getProviders({
        route,
        locality: location,
        search: searchQuery,
        deviceType: route === 'Donate' ? deviceType : '',
        verifiedOnly,
      })
      .then((res) => setProviders(res.providers || []))
      .catch(() => setProviders([]))
      .finally(() => setLoadingProviders(false));
  }, [route, step, location, searchQuery, deviceType, verifiedOnly]);

  const privacySteps = (OS_PRIVACY_GUIDES[privacyOs] || OS_PRIVACY_GUIDES.Android).steps;
  const readinessScore = Math.round((checks.filter(Boolean).length / privacySteps.length) * 100);

  function handlePhotoScan(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
    const fname = file.name.toLowerCase();
    if (fname.includes('lap') || fname.includes('mac') || fname.includes('dell')) {
      setDeviceType('Laptop');
    } else if (fname.includes('tab') || fname.includes('ipad')) {
      setDeviceType('Tablet');
    } else if (fname.includes('charg') || fname.includes('cable')) {
      setDeviceType('Charger / cables');
    }
    onToast('Photo attached to device scanner!');
  }

  async function saveToInventory() {
    if (!user) return onRequireAuth();
    try {
      const res = await api.addDevice({
        device_type: deviceType,
        brand_model,
        condition,
        age_years,
      });
      setDeviceId(res.device.id);
      onDeviceSaved(res.device);
      onToast(`Saved! Device QR ID: ${res.device.device_qr_id}`);
    } catch (err) {
      onToast(err.message);
    }
  }

  function pickRoute(nextRoute) {
    setRoute(nextRoute);
    setMethod(METHODS_BY_ROUTE[nextRoute]?.[0] || nextRoute);
    setSelectedProvider(null);
    setHandoverMode(
      nextRoute === 'Reuse' ? 'Keep and reuse' : nextRoute === 'Recycle' ? 'Drop-off' : 'Pickup'
    );
    setStep(3);
  }

  async function handleConfirm() {
    if (!user) return onRequireAuth();
    if (!acknowledged) {
      onToast('Please acknowledge the handover guidance.');
      return;
    }
    setSubmitting(true);
    try {
      let privacy_record_id = '';
      if (readinessScore > 0) {
        const prv = await api.createPrivacyRecord({
          device_os: privacyOs,
          device_type: deviceType,
          checklist: checks,
          pro_assist_requested: shreddingRequested,
        });
        privacy_record_id = prv.record.record_id;
      }

      const res = await api.createHandover({
        device_id: deviceId,
        route,
        device_type: deviceType,
        brand_model,
        condition,
        method: method || route,
        provider_id: selectedProvider?.id || null,
        provider_name: selectedProvider?.name || customProvider || 'Self-arranged / Direct',
        handover_mode: handoverMode,
        scheduled_date: scheduledDate,
        locality: location,
        privacy_checklist: checks,
        privacy_readiness_score: readinessScore,
        privacy_record_id,
        shredding_requested: shreddingRequested,
      });
      setConfirmedHandover(res.handover);
      onCompleted(res.handover, res.user);
      setStep(6);
    } catch (err) {
      onToast(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (step === 6 && confirmedHandover) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: '24px 18px' }}>
        <CheckCircle2 size={54} color="#286b4c" style={{ marginBottom: 8 }} />
        <h2>Handover Registered!</h2>
        <p className="muted">
          Saved to SQLite under Smart QR ID <b>{confirmedHandover.tracking_id}</b>.
        </p>

        <div className="qr-box">
          <QrCodeSvg
            value={JSON.stringify({
              app: 'E-Waste Saathi',
              trackingId: confirmedHandover.tracking_id,
            })}
            size={168}
            title={`QR for ${confirmedHandover.tracking_id}`}
          />
          <div style={{ marginTop: 8 }}>
            <span className="pill dark">{confirmedHandover.tracking_id}</span>
          </div>
          <small style={{ display: 'block', marginTop: 6 }}>
            <Lock size={11} style={{ verticalAlign: 'text-bottom', marginRight: 3 }} />
            Zero PII encoded in QR code.
          </small>
        </div>

        <div className="row-wrap" style={{ justifyContent: 'center', margin: '10px 0' }}>
          <span className="pill">+{confirmedHandover.points_awarded} eco points</span>
          <span className="pill blue">{confirmedHandover.co2_saved_kg} kg CO₂ saved</span>
          {confirmedHandover.privacy_record_id && (
            <span className="pill">Privacy Record: {confirmedHandover.privacy_record_id}</span>
          )}
          {confirmedHandover.donation_receipt_id && (
            <span className="pill dark">Donation Receipt: {confirmedHandover.donation_receipt_id}</span>
          )}
        </div>

        <button className="full" onClick={onBackHome}>
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div>
      {step > 1 ? (
        <button className="ghost" onClick={() => setStep(step - 1)} style={{ marginBottom: 8 }}>
          <ArrowLeft size={16} /> Back
        </button>
      ) : (
        <button className="ghost" onClick={onBackHome} style={{ marginBottom: 8 }}>
          <ArrowLeft size={16} /> Home
        </button>
      )}

      <div className="progress-bar">
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className={i <= step ? 'on' : ''} />
        ))}
      </div>

      {step === 1 && (
        <div>
          <h2>Tell us about your device</h2>
          <p className="muted">Scan, pick from your saved devices, or enter details.</p>

          {devices.length > 0 && (
            <div className="chip-row">
              {devices.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`chip ${deviceId === d.id ? 'active' : ''}`}
                  onClick={() => {
                    setDeviceId(d.id);
                    setDeviceType(d.device_type);
                    setBrandModel(d.brand_model);
                    setCondition(d.condition);
                    setAgeYears(d.age_years);
                  }}
                >
                  {d.brand_model || d.device_type}
                </button>
              ))}
            </div>
          )}

          <div className="panel">
            <div className="row" style={{ marginBottom: 8 }}>
              <label className="field-label" style={{ margin: 0 }}>
                Device category
              </label>
              <label
                style={{
                  fontSize: 12,
                  fontWeight: 650,
                  color: '#17563d',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Camera size={14} /> Photo Scan
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoScan}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {photoPreview && (
              <div style={{ marginBottom: 10 }}>
                <img
                  src={photoPreview}
                  alt="Device preview"
                  style={{
                    width: '100%',
                    maxHeight: 130,
                    objectFit: 'cover',
                    borderRadius: 12,
                    border: '1px solid #dce7df',
                  }}
                />
              </div>
            )}

            <select value={deviceType} onChange={(e) => setDeviceType(e.target.value)}>
              {DEVICE_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>

            <label className="field-label">Brand & model (optional)</label>
            <input
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              placeholder="e.g. OnePlus Nord, Dell Inspiron 15"
            />

            <div className="row" style={{ gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="field-label">Condition</label>
                <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                  {CONDITIONS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div style={{ width: 96 }}>
                <label className="field-label">Age (yrs)</label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={ageYears}
                  onChange={(e) => setAgeYears(Number(e.target.value))}
                />
              </div>
            </div>

            <button type="button" className="secondary sm" onClick={saveToInventory}>
              <BookmarkPlus size={14} /> Save to Home Inventory
            </button>
          </div>

          {estimate && (
            <div className="panel highlight">
              <div className="row" style={{ marginBottom: 6 }}>
                <strong>
                  <Sparkles size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                  Smart Value & Route Estimator
                </strong>
                <span className="pill dark">Best: {estimate.recommended_route}</span>
              </div>
              <p style={{ fontSize: 13.5, marginBottom: 6 }}>
                Est. Value: <b>₹{estimate.estimated_value_min} – ₹{estimate.estimated_value_max}</b> ·{' '}
                <span>+{estimate.points_preview} eco pts</span>
              </p>
              <small>{estimate.reason}</small>
            </div>
          )}

          <button
            className="full"
            onClick={() => (route ? pickRoute(route) : setStep(2))}
          >
            {route ? `Continue to ${route} options →` : 'Choose responsible option →'}
          </button>
        </div>
      )}

      {step === 2 && (
        <div>
          <h2>Choose a responsible option</h2>
          <p className="muted">
            {brandModel || deviceType} · {condition}
          </p>

          <div className="grid-2">
            {Object.entries(ROUTE_META).map(([r, meta]) => {
              const Icon = ROUTE_ICONS[r];
              const isRec = estimate?.recommended_route === r;
              return (
                <button
                  key={r}
                  className={`tile ${meta.className}`}
                  onClick={() => pickRoute(r)}
                >
                  <div className="row" style={{ width: '100%' }}>
                    <span className="tile-icon">
                      <Icon size={20} />
                    </span>
                    {isRec && <span className="pill dark">Best fit</span>}
                  </div>
                  <div>
                    <div className="tile-title">{r}</div>
                    <div className="tile-sub">{meta.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 3 && (
        <div>
          <h2>{route} your {deviceType.toLowerCase()}</h2>
          <p className="muted">
            {route === 'Donate'
              ? `Showing NGOs accepting ${deviceType} near ${location || 'Bengaluru'}`
              : `Partners near ${location || 'Bengaluru'} · Verified partners appear first`}
          </p>

          <label className="field-label">Select approach</label>
          <div className="chip-row">
            {(METHODS_BY_ROUTE[route] || []).map((m) => (
              <button
                key={m}
                type="button"
                className={`chip ${method === m ? 'active' : ''}`}
                onClick={() => setMethod(m)}
              >
                {m}
              </button>
            ))}
          </div>

          {route === 'Reuse' && estimate && (
            <div className="panel">
              <h3 style={{ marginBottom: 6 }}>Smart reuse & resale options</h3>
              {estimate.reuse_ideas.map((idea) => (
                <p key={idea} style={{ fontSize: 13, marginBottom: 6 }}>
                  • {idea}
                </p>
              ))}
              <div className="row-wrap" style={{ marginTop: 8 }}>
                <a className="link-inline" href="https://www.amazon.in/" target="_blank" rel="noreferrer">
                  Amazon Exchange <ExternalLink size={13} />
                </a>
                <a className="link-inline" href="https://www.flipkart.com/" target="_blank" rel="noreferrer">
                  Flipkart Reset <ExternalLink size={13} />
                </a>
              </div>
            </div>
          )}

          {route === 'Repair' && estimate && (
            <div className="panel">
              <h3 style={{ marginBottom: 6 }}>Smart repair assistant</h3>
              {estimate.repair_tips.map((tip) => (
                <p key={tip} style={{ fontSize: 13, marginBottom: 5 }}>
                  • {tip}
                </p>
              ))}
            </div>
          )}

          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: 18, color: '#62756b' }} />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${route.toLowerCase()} partners...`}
                style={{ paddingLeft: 34, margin: '4px 0' }}
              />
            </div>
            <button
              type="button"
              className={`chip ${verifiedOnly ? 'active' : ''}`}
              onClick={() => setVerifiedOnly((v) => !v)}
            >
              Verified only
            </button>
          </div>

          {loadingProviders ? (
            <div className="panel">Loading partners from database...</div>
          ) : (
            providers.map((p) => {
              const active = selectedProvider?.id === p.id;
              return (
                <div
                  key={p.id}
                  className={`panel ${active ? 'highlight' : ''}`}
                  onClick={() => setSelectedProvider(p)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="row">
                    <strong>{p.name}</strong>
                    <span className="pill">
                      <Star size={11} /> {p.rating}
                    </span>
                  </div>
                  <div className="row-wrap" style={{ margin: '6px 0' }}>
                    <span className={`pill ${p.verified ? '' : 'red'}`}>
                      {p.verified ? '✓ ' : '⚠ '}
                      {p.verification_badge || (p.verified ? 'Verified' : 'Unverified')}
                    </span>
                    {p.local_match && <span className="pill dark">Near you</span>}
                    <span className="pill">{p.locality}</span>
                  </div>
                  <p className="muted" style={{ marginBottom: 6 }}>
                    {p.description}
                  </p>
                  <small style={{ display: 'block', marginBottom: 6 }}>
                    Accepts: {p.accepted_devices}
                  </small>
                  <div className="row">
                    <a
                      className="link-inline"
                      href={mapsSearchUrl(p.name, p.locality)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MapPin size={13} /> Maps
                    </a>
                    <button
                      type="button"
                      className={active ? 'sm' : 'secondary sm'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedProvider(p);
                      }}
                    >
                      {active ? 'Selected ✓' : 'Select'}
                    </button>
                  </div>
                </div>
              );
            })
          )}

          <div className="panel">
            <label className="field-label">Or enter custom shop / plan (optional)</label>
            <input
              value={customProvider}
              onChange={(e) => setCustomProvider(e.target.value)}
              placeholder="e.g. Local technician or self-reuse"
            />
            <div className="row" style={{ gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="field-label">Handover mode</label>
                <select value={handoverMode} onChange={(e) => setHandoverMode(e.target.value)}>
                  <option>Pickup</option>
                  <option>Drop-off</option>
                  <option>Arrange directly</option>
                  <option>Keep and reuse</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label className="field-label">Preferred date</label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          <button className="full" onClick={() => setStep(4)}>
            Continue to Privacy Shield →
          </button>
        </div>
      )}

      {step === 4 && (
        <div>
          <div className="panel shield-card">
            <div className="row">
              <div>
                <span className="eyebrow" style={{ color: '#cce2b8' }}>
                  Saathi Privacy Shield
                </span>
                <h2 style={{ margin: 0 }}>{readinessScore}% Ready</h2>
              </div>
              <ShieldCheck size={28} color="#d3ec9e" />
            </div>
            <div className="score-track">
              <div className="score-fill" style={{ width: `${readinessScore}%` }} />
            </div>
            <small>Select platform instructions for your {deviceType.toLowerCase()}.</small>
          </div>

          <div className="chip-row">
            {Object.keys(OS_PRIVACY_GUIDES).map((k) => (
              <button
                key={k}
                type="button"
                className={`chip ${privacyOs === k ? 'active' : ''}`}
                onClick={() => {
                  setPrivacyOs(k);
                  setChecks([false, false, false, false]);
                }}
              >
                {OS_PRIVACY_GUIDES[k].label}
              </button>
            ))}
          </div>

          <div className="panel">
            {privacySteps.map((item, i) => (
              <label key={item} className="check-row">
                <input
                  type="checkbox"
                  checked={checks[i]}
                  onChange={() =>
                    setChecks((prev) => prev.map((v, idx) => (idx === i ? !v : v)))
                  }
                />
                <span>{item}</span>
              </label>
            ))}
          </div>

          <div className="panel">
            <label className="check-row" style={{ padding: 0, borderBottom: 0 }}>
              <input
                type="checkbox"
                checked={shreddingRequested}
                onChange={(e) => setShreddingRequested(e.target.checked)}
              />
              <div>
                <strong>Request Professional Data-Wiping Assistance (+20 bonus pts)</strong>
                <br />
                <small>Verified Data Wiping Certificate is issued once an authorized partner confirms erasure.</small>
              </div>
            </label>
          </div>

          <div className="notice">
            <AlertTriangle size={17} style={{ flexShrink: 0 }} />
            <span>
              Do not open or puncture damaged or swollen batteries. Ask an authorized specialist for safe handling.
            </span>
          </div>

          <button className="full" onClick={() => setStep(5)}>
            Review handover summary →
          </button>
        </div>
      )}

      {step === 5 && (
        <div>
          <h2>Safe device handover</h2>
          <p className="muted">Confirm details to generate your zero-PII QR tracking ID.</p>

          <div className="panel">
            <div className="row">
              <span className="pill dark">{route}</span>
              <span className="pill">Privacy Readiness {readinessScore}%</span>
            </div>
            <h3 style={{ marginTop: 8 }}>
              {brandModel || deviceType} ({condition})
            </h3>
            <p className="muted" style={{ marginBottom: 6 }}>
              Method: {method || route} · {handoverMode}
            </p>
            <p className="muted" style={{ marginBottom: 6 }}>
              Partner: <b>{selectedProvider?.name || customProvider || 'Self-arranged / Direct'}</b>
            </p>
            <small>
              Scheduled: {scheduledDate}
              {shreddingRequested ? ' · Professional wiping assistance requested' : ''}
            </small>
          </div>

          <div className="panel">
            <label className="check-row" style={{ padding: 0, borderBottom: 0 }}>
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
              />
              <span>
                I confirm my device details are accurate and understand my QR code exposes no personal details.
              </span>
            </label>
          </div>

          <button className="full" onClick={handleConfirm} disabled={submitting}>
            {submitting ? 'Saving to database...' : 'Confirm & Generate Smart QR →'}
          </button>
        </div>
      )}
    </div>
  );
}
