import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  FileCheck2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { OS_PRIVACY_GUIDES } from '../lib/constants';

function Toggle({ on, onClick, label }) {
  return (
    <button
      type="button"
      className={`toggle-btn ${on ? 'on' : ''}`}
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
    >
      <span className="toggle-knob" />
    </button>
  );
}

export default function PrivacyShieldPage({
  user,
  handovers,
  onRequireAuth,
  onAccountDeleted,
  onToast,
}) {
  const [subTab, setSubTab] = useState('shield');
  const [osKey, setOsKey] = useState('Android');
  const [checks, setChecks] = useState([false, false, false, false]);
  const [proAssist, setProAssist] = useState(false);
  const [savingRecord, setSavingRecord] = useState(false);
  const [records, setRecords] = useState([]);
  const [controlData, setControlData] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const guide = OS_PRIVACY_GUIDES[osKey];
  const score = Math.round((checks.filter(Boolean).length / guide.steps.length) * 100);

  function loadPrivacyData() {
    if (!user) return;
    api
      .getPrivacyRecords()
      .then((res) => setRecords(res.records || []))
      .catch(() => {});
    api
      .getPrivacyControl()
      .then(setControlData)
      .catch(() => {});
  }

  useEffect(() => {
    loadPrivacyData();
  }, [user]);

  function switchOs(nextOs) {
    setOsKey(nextOs);
    setChecks([false, false, false, false]);
  }

  async function savePreparationRecord() {
    if (!user) return onRequireAuth();
    setSavingRecord(true);
    try {
      const res = await api.createPrivacyRecord({
        device_os: osKey,
        device_type: osKey === 'Laptop' ? 'Laptop' : 'Smartphone',
        checklist: checks,
        pro_assist_requested: proAssist,
      });
      setRecords((prev) => [res.record, ...prev]);
      onToast(`Privacy Preparation Record ${res.record.record_id} saved!`);
    } catch (err) {
      onToast(err.message);
    } finally {
      setSavingRecord(false);
    }
  }

  async function toggleSetting(field) {
    if (!user) return onRequireAuth();
    if (!controlData?.settings) return;
    const nextVal = !controlData.settings[field];
    try {
      const res = await api.updatePrivacyControl({ [field]: nextVal });
      setControlData((prev) => ({ ...prev, settings: res.settings }));
      onToast('Privacy preference updated.');
    } catch (err) {
      onToast(err.message);
    }
  }

  async function handleDeleteAccount() {
    try {
      const res = await api.deleteAccount();
      setConfirmDelete(false);
      onToast(res.message || 'Personal data deleted.');
      onAccountDeleted();
    } catch (err) {
      onToast(err.message);
    }
  }

  const verifiedCerts = (handovers || []).filter((h) => h.erasure_verified && h.wipe_certificate_id);

  return (
    <div>
      <h2>Saathi Privacy Shield</h2>
      <p className="muted">
        Protect personal data before handover and manage everything the app stores.
      </p>

      <div className="chip-row" style={{ marginTop: 10 }}>
        <button
          className={`chip ${subTab === 'shield' ? 'active' : ''}`}
          onClick={() => setSubTab('shield')}
        >
          <ShieldCheck size={13} /> Data Wipe Shield
        </button>
        <button
          className={`chip ${subTab === 'control' ? 'active' : ''}`}
          onClick={() => setSubTab('control')}
        >
          <Lock size={13} /> Privacy Control Centre
        </button>
      </div>

      {subTab === 'shield' && (
        <div>
          <div className="panel shield-card">
            <div className="row">
              <div>
                <span className="eyebrow" style={{ color: '#cce2b8' }}>
                  Privacy Readiness Score
                </span>
                <h1 style={{ fontSize: 34, margin: 0 }}>{score}%</h1>
              </div>
              <span className="pill" style={{ background: '#d3ec9e', color: '#133a28' }}>
                {score === 100 ? 'Ready for Handover' : 'In Preparation'}
              </span>
            </div>
            <div className="score-track">
              <div className="score-fill" style={{ width: `${score}%` }} />
            </div>
            <small>
              Complete all {guide.label} steps below to unlock your Privacy Preparation Record.
            </small>
          </div>

          <label className="field-label">Choose device platform</label>
          <div className="chip-row" style={{ marginTop: 6 }}>
            {Object.keys(OS_PRIVACY_GUIDES).map((k) => (
              <button
                key={k}
                type="button"
                className={`chip ${osKey === k ? 'active' : ''}`}
                onClick={() => switchOs(k)}
              >
                {OS_PRIVACY_GUIDES[k].label}
              </button>
            ))}
          </div>

          <div className="panel">
            <h3>{guide.label} Step-by-Step Checklist</h3>
            {guide.steps.map((step, idx) => (
              <label key={step} className="check-row">
                <input
                  type="checkbox"
                  checked={checks[idx]}
                  onChange={() =>
                    setChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                  }
                />
                <span>{step}</span>
              </label>
            ))}
          </div>

          <div className="panel">
            <h3 style={{ marginBottom: 6 }}>Factory Reset vs. Secure Data Erasure</h3>
            <small style={{ display: 'block', marginBottom: 6 }}>
              <strong>Factory Reset:</strong> Often clears only file indexes on older or unencrypted drives — deleted files can sometimes be recovered with forensic tools.
            </small>
            <small style={{ display: 'block' }}>
              <strong>Secure Data Erasure:</strong> Uses full-disk encryption key destruction (cryptographic wipe), multi-pass overwriting, or witnessed physical shredding so data is unrecoverable.
            </small>
          </div>

          <div className="panel">
            <label className="check-row" style={{ padding: 0, borderBottom: 0 }}>
              <input
                type="checkbox"
                checked={proAssist}
                onChange={(e) => setProAssist(e.target.checked)}
              />
              <div>
                <strong>Request Professional Data-Wiping Assistance</strong>
                <br />
                <small>Partner technician performs witnessed erasure or storage shredding.</small>
              </div>
            </label>
          </div>

          <button
            className="full"
            disabled={savingRecord || score < 100}
            onClick={savePreparationRecord}
          >
            <FileCheck2 size={16} />
            {savingRecord
              ? 'Generating Record...'
              : score < 100
              ? `Complete all steps (${score}%) to generate record`
              : 'Generate Privacy Preparation Record'}
          </button>

          {records.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <h3>My Privacy Preparation Records</h3>
              {records.map((r) => (
                <div key={r.id} className="panel">
                  <div className="row">
                    <span className="pill dark">{r.record_id}</span>
                    <span className="pill">{r.readiness_score}% Ready</span>
                  </div>
                  <small style={{ display: 'block', marginTop: 6 }}>
                    Platform: <b>{r.device_os}</b> · {r.pro_assist_requested ? 'Pro assistance requested' : 'Self-prepared'} · {r.created_at}
                  </small>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 14 }}>
            <h3>Verified Data Wiping Certificates</h3>
            <small style={{ display: 'block', marginBottom: 6 }}>
              Issued <b>only</b> when an authorized NGO or recycling partner independently verifies data erasure.
            </small>
            {verifiedCerts.length === 0 ? (
              <div className="notice">
                <ShieldAlert size={16} style={{ flexShrink: 0 }} />
                <span>
                  No verified certificates yet. After handing over a device, an authorized partner issues the certificate upon verification.
                </span>
              </div>
            ) : (
              verifiedCerts.map((h) => (
                <div key={h.id} className="panel highlight">
                  <div className="row">
                    <strong>
                      <Award size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                      {h.wipe_certificate_id}
                    </strong>
                    <span className="pill">Verified</span>
                  </div>
                  <small style={{ display: 'block', marginTop: 5 }}>
                    Tracking: {h.tracking_id} · Verified by <b>{h.erasure_verified_by}</b> ({h.erasure_verified_at})
                  </small>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'control' && (
        <div>
          {!user ? (
            <div className="panel" style={{ textAlign: 'center' }}>
              <p className="muted">Sign in to inspect your stored personal data and permissions.</p>
              <button className="full" onClick={onRequireAuth}>
                Sign In
              </button>
            </div>
          ) : (
            <>
              <div className="panel">
                <h3>
                  <Eye size={16} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                  Data We Collect (Minimal Policy)
                </h3>
                <small style={{ display: 'block', marginBottom: 4 }}>
                  <strong>Name:</strong> {controlData?.collected_data?.name || user.name}
                </small>
                <small style={{ display: 'block', marginBottom: 4 }}>
                  <strong>Email:</strong> {controlData?.collected_data?.email || user.email}
                </small>
                <small style={{ display: 'block', marginBottom: 4 }}>
                  <strong>Phone:</strong> {controlData?.collected_data?.phone || 'Not provided'}
                </small>
                <small style={{ display: 'block', marginBottom: 6 }}>
                  <strong>Locality:</strong> {controlData?.collected_data?.location || user.location}
                </small>
                <div className="notice" style={{ marginBottom: 0 }}>
                  <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                  <span>
                    {controlData?.collected_data?.encryption}. {controlData?.collected_data?.qr_exposure}.
                  </span>
                </div>
              </div>

              <div className="panel">
                <h3>Permissions & Consent Management</h3>
                <div className="switch-row">
                  <div>
                    <strong>Location Access</strong>
                    <br />
                    <small>Used only to find nearby repair shops, NGOs & bins.</small>
                  </div>
                  <Toggle
                    on={Boolean(controlData?.settings?.location_permission)}
                    onClick={() => toggleSetting('location_permission')}
                    label="Location permission"
                  />
                </div>
                <div className="switch-row">
                  <div>
                    <strong>Camera / Photo Scan</strong>
                    <br />
                    <small>Optional photo upload during device identification.</small>
                  </div>
                  <Toggle
                    on={Boolean(controlData?.settings?.camera_permission)}
                    onClick={() => toggleSetting('camera_permission')}
                    label="Camera permission"
                  />
                </div>
                <div className="switch-row">
                  <div>
                    <strong>Partner Handover Consent</strong>
                    <br />
                    <small>Share pickup slot & locality with your selected partner only.</small>
                  </div>
                  <Toggle
                    on={Boolean(controlData?.settings?.partner_sharing_consent)}
                    onClick={() => toggleSetting('partner_sharing_consent')}
                    label="Partner sharing consent"
                  />
                </div>
                <div className="switch-row">
                  <div>
                    <strong>Anonymous Impact Analytics</strong>
                    <br />
                    <small>Aggregate e-waste kg diverted without personal identifiers.</small>
                  </div>
                  <Toggle
                    on={Boolean(controlData?.settings?.analytics_consent)}
                    onClick={() => toggleSetting('analytics_consent')}
                    label="Analytics consent"
                  />
                </div>
              </div>

              <div className="panel">
                <h3>Partner Access Log</h3>
                {(controlData?.access_logs || []).length === 0 ? (
                  <small>No partner has accessed your handover data yet.</small>
                ) : (
                  controlData.access_logs.map((log) => (
                    <div
                      key={log.id}
                      style={{ padding: '8px 0', borderTop: '1px solid #edf3ed' }}
                    >
                      <div className="row">
                        <strong style={{ fontSize: 13 }}>{log.partner_name}</strong>
                        <span className="pill">{log.tracking_id}</span>
                      </div>
                      <small style={{ display: 'block' }}>
                        Accessed: {log.accessed_fields}
                      </small>
                      <small>Purpose: {log.purpose} · {log.accessed_at}</small>
                    </div>
                  ))
                )}
              </div>

              <div className="panel">
                <h3>Delete Account & Personal Data</h3>
                <small style={{ display: 'block', marginBottom: 10 }}>
                  Permanently erase your stored profile, saved devices, privacy records, and access logs from SQLite.
                </small>
                {!confirmDelete ? (
                  <button
                    type="button"
                    className="danger full"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={15} /> Request Personal Data Deletion
                  </button>
                ) : (
                  <div className="notice" style={{ flexDirection: 'column', gap: 8 }}>
                    <span>
                      <AlertTriangle size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                      Confirm permanent deletion of your personal data?
                    </span>
                    <div className="row" style={{ width: '100%' }}>
                      <button type="button" className="secondary sm" onClick={() => setConfirmDelete(false)}>
                        Cancel
                      </button>
                      <button type="button" className="danger sm" onClick={handleDeleteAccount}>
                        Yes, Delete Permanently
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
