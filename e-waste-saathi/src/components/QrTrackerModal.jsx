import { useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  FileCheck2,
  HeartHandshake,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { HANDOVER_STAGES } from '../lib/constants';
import QrCodeSvg from './QrCodeSvg';

export default function QrTrackerModal({
  handover,
  userRole,
  onAdvanceStatus,
  onOpenAuth,
  onClose,
}) {
  const [busy, setBusy] = useState(false);
  const qrWrapRef = useRef(null);

  if (!handover) return null;

  const isDeviceQr = Boolean(handover.isDeviceQr);
  const trackingId = handover.tracking_id || handover.device_qr_id || 'DEV-2026-0000';
  // STRICT PRIVACY RULE: Never expose personal details (name, email, phone, address) inside QR codes!
  const anonymousQrPayload = JSON.stringify({
    app: 'E-Waste Saathi',
    trackingId,
  });

  const currentStageIdx = Math.max(0, HANDOVER_STAGES.indexOf(handover.status || 'Registered'));
  const isDone = handover.status === 'Completed';

  async function handleAdvance() {
    if (!onAdvanceStatus || !handover.id) return;
    setBusy(true);
    try {
      await onAdvanceStatus(handover.id);
    } finally {
      setBusy(false);
    }
  }

  function downloadQrSvg() {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trackingId}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 8 }}>
          <div>
            <span className="eyebrow">
              {isDeviceQr ? 'Registered Device QR ID' : 'Smart QR Tracking'}
            </span>
            <h2 style={{ margin: 0 }}>{trackingId}</h2>
          </div>
          <button className="ghost" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="qr-box" ref={qrWrapRef}>
          <QrCodeSvg value={anonymousQrPayload} size={168} title={`QR for ${trackingId}`} />
          <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 10 }}>
            <span className="pill dark">
              {handover.route || handover.recommended_route} · {handover.device_type}
            </span>
            <button type="button" className="secondary sm" onClick={downloadQrSvg}>
              <Download size={13} /> Save QR
            </button>
          </div>
          <small style={{ display: 'block', marginTop: 8 }}>
            <Lock size={11} style={{ verticalAlign: 'text-bottom', marginRight: 3 }} />
            Zero PII QR: encodes only ID <b>{trackingId}</b>. No phone, email, or name is stored in the QR.
          </small>
        </div>

        {!isDeviceQr && (
          <div className="timeline-5">
            {HANDOVER_STAGES.map((stage, idx) => (
              <div key={stage} className={`timeline-step ${idx <= currentStageIdx ? 'done' : ''}`}>
                <div className="timeline-dot">{idx < currentStageIdx ? '✓' : idx + 1}</div>
                {stage}
              </div>
            ))}
          </div>
        )}

        {handover.partner_received_at && (
          <div className="panel highlight">
            <div className="row">
              <strong>
                <CheckCircle2 size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                Partner Receipt Confirmed
              </strong>
              <span className="pill">Received</span>
            </div>
            <small style={{ display: 'block', marginTop: 4 }}>
              {handover.partner_received_note || `Confirmed by ${handover.provider_name}`} (
              {handover.partner_received_at})
            </small>
          </div>
        )}

        <div className="panel">
          <div className="row">
            <strong>{handover.provider_name || 'Home E-Waste Inventory'}</strong>
            {handover.points_awarded > 0 && (
              <span className="pill">+{handover.points_awarded} pts</span>
            )}
          </div>
          <p className="muted" style={{ marginTop: 6, marginBottom: 4 }}>
            {handover.brand_model || handover.device_type} ({handover.condition})
            {handover.handover_mode ? ` · ${handover.handover_mode}` : ''}
          </p>
          {!isDeviceQr && (
            <small>
              Date: {handover.scheduled_date} · {handover.weight_kg} kg ({handover.co2_saved_kg} kg
              CO₂ saved)
            </small>
          )}
        </div>

        {!isDeviceQr && (
          <div className="panel">
            <div className="row" style={{ marginBottom: 6 }}>
              <strong>
                <ShieldCheck size={16} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                Privacy & Erasure Status
              </strong>
              <span className="pill">Readiness {handover.privacy_readiness_score || 0}%</span>
            </div>
            {handover.privacy_record_id && (
              <small style={{ display: 'block', marginBottom: 4 }}>
                <FileCheck2 size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                Privacy Preparation Record: <b>{handover.privacy_record_id}</b>
              </small>
            )}
            {handover.erasure_verified ? (
              <div className="panel highlight" style={{ marginBottom: 0, marginTop: 8 }}>
                <div className="row">
                  <strong>
                    <Award size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                    Verified Data Wiping Certificate
                  </strong>
                  <span className="pill dark">{handover.wipe_certificate_id}</span>
                </div>
                <small style={{ display: 'block', marginTop: 4 }}>
                  Independently verified by <b>{handover.erasure_verified_by}</b> (
                  {handover.erasure_verified_at}).
                </small>
              </div>
            ) : (
              <div className="notice" style={{ marginBottom: 0, marginTop: 8 }}>
                <span>
                  <strong>Verified Data Wiping Certificate pending:</strong> Issued only after an
                  authorized partner independently verifies data erasure.
                </span>
              </div>
            )}
          </div>
        )}

        {handover.route === 'Donate' && handover.donation_receipt_id && (
          <div className="panel highlight">
            <div className="row">
              <strong>
                <HeartHandshake size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                Donation Confirmation Receipt
              </strong>
              <span className="pill dark">{handover.donation_receipt_id}</span>
            </div>
            <small style={{ display: 'block', marginTop: 4 }}>
              Recipient: <b>{handover.provider_name}</b> · Item:{' '}
              {handover.brand_model || handover.device_type}
            </small>
          </div>
        )}

        {!isDeviceQr && !isDone && (
          <>
            {userRole === 'ngo' || userRole === 'recycler' || userRole === 'admin' ? (
              <button className="full" onClick={handleAdvance} disabled={busy}>
                <ArrowRight size={16} />
                {busy ? 'Updating...' : `Advance to "${HANDOVER_STAGES[currentStageIdx + 1]}"`}
              </button>
            ) : (
              onOpenAuth && (
                <button type="button" className="secondary full" onClick={onOpenAuth}>
                  Switch to NGO / Recycler Role to Confirm Receipt & Verify Wipe →
                </button>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
