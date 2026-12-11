import { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Database,
  Download,
  Lock,
  LogOut,
  Save,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { api, getApiBase, isNativeApp, setApiBase } from '../lib/api';
import QrCodeSvg from '../components/QrCodeSvg';

export default function ProfilePage({
  user,
  onUserUpdate,
  onOpenAuth,
  onOpenShield,
  onLogout,
  onRefresh,
  onToast,
  installPrompt,
  onInstallApp,
}) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [location, setLocation] = useState(user?.location || '');
  const [saving, setSaving] = useState(false);

  const [partnerQueue, setPartnerQueue] = useState([]);
  const [loadingPartner, setLoadingPartner] = useState(false);
  const [netInfo, setNetInfo] = useState(null);
  const [serverUrl, setServerUrl] = useState(getApiBase());

  const isPartner = user && (user.role === 'ngo' || user.role === 'recycler' || user.role === 'admin');

  useEffect(() => {
    api.networkInfo().then(setNetInfo).catch(() => {});
  }, []);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setLocation(user?.location || '');
    if (isPartner) {
      setLoadingPartner(true);
      api
        .getPartnerHandovers()
        .then((res) => setPartnerQueue(res.handovers || []))
        .catch(() => {})
        .finally(() => setLoadingPartner(false));
    }
  }, [user, isPartner]);

  async function handleSave(e) {
    e.preventDefault();
    if (!user) return onOpenAuth();
    setSaving(true);
    try {
      const res = await api.updateProfile({ name, phone, location });
      onUserUpdate(res.user);
      onToast('Profile saved (phone AES-256-GCM encrypted)!');
    } catch (err) {
      onToast(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function partnerAction(fn, successMsg) {
    try {
      const res = await fn();
      setPartnerQueue((prev) =>
        prev.map((h) => (h.id === res.handover.id ? res.handover : h))
      );
      onToast(successMsg);
      onRefresh();
    } catch (err) {
      onToast(err.message);
    }
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>Profile & Security</h2>
        <button className="secondary sm" onClick={onOpenAuth}>
          Switch Role / Account
        </button>
      </div>

      {!user ? (
        <div className="panel" style={{ textAlign: 'center' }}>
          <p className="muted">Sign in as a Citizen, NGO Partner, or Authorized Recycler.</p>
          <button className="full" onClick={onOpenAuth}>
            Sign In / Role Switcher
          </button>
        </div>
      ) : (
        <>
          <form className="panel" onSubmit={handleSave}>
            <div className="row-wrap" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <span className="pill">
                <UserCheck size={12} /> {user.email}
              </span>
              <div className="row" style={{ gap: 6 }}>
                <span className="pill dark">Role: {(user.role || 'user').toUpperCase()}</span>
                <button type="button" className="ghost sm" onClick={onLogout}>
                  <LogOut size={14} />
                </button>
              </div>
            </div>

            <label className="field-label">Full name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required />

            <label className="field-label">Phone number (AES-256-GCM encrypted at rest)</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />

            <label className="field-label">Locality / City</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Bengaluru, Jayanagar"
            />

            <button type="submit" className="full" disabled={saving}>
              <Save size={15} /> {saving ? 'Saving...' : 'Save profile'}
            </button>
          </form>

          {isPartner && (
            <div className="panel highlight">
              <div className="row" style={{ marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>
                  <Building2 size={16} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                  Partner Verification Portal (RBAC)
                </h3>
                <span className="pill dark">{user.partner_org || user.role}</span>
              </div>
              <small style={{ display: 'block', marginBottom: 10 }}>
                Only authorized NGO & Recycling Partner roles can confirm device receipt and issue Verified Data Wiping Certificates.
              </small>

              {loadingPartner ? (
                <small>Loading incoming devices...</small>
              ) : (
                partnerQueue.slice(0, 6).map((h) => (
                  <div key={h.id} className="panel" style={{ marginBottom: 8 }}>
                    <div className="row">
                      <span className="pill dark">{h.tracking_id}</span>
                      <span className="pill">{h.status}</span>
                    </div>
                    <strong style={{ display: 'block', marginTop: 6, fontSize: 13.5 }}>
                      {h.route} · {h.brand_model || h.device_type} ({h.condition})
                    </strong>
                    <small style={{ display: 'block', marginBottom: 8 }}>
                      Target: {h.provider_name} · Readiness: {h.privacy_readiness_score}%
                      {h.wipe_certificate_id ? ` · Cert: ${h.wipe_certificate_id}` : ''}
                    </small>
                    <div className="row-wrap">
                      {!h.partner_received_at && (
                        <button
                          type="button"
                          className="sm"
                          onClick={() =>
                            partnerAction(
                              () => api.partnerConfirmReceipt(h.id),
                              `Receipt confirmed for ${h.tracking_id}`
                            )
                          }
                        >
                          <CheckCircle2 size={13} /> Confirm Receipt
                        </button>
                      )}
                      {!h.erasure_verified && (
                        <button
                          type="button"
                          className="sm"
                          onClick={() =>
                            partnerAction(
                              () => api.partnerVerifyErasure(h.id),
                              `Verified Data Wiping Certificate issued for ${h.tracking_id}!`
                            )
                          }
                        >
                          <Award size={13} /> Verify Erasure & Issue Cert
                        </button>
                      )}
                      {h.status !== 'Completed' && (
                        <button
                          type="button"
                          className="secondary sm"
                          onClick={() =>
                            partnerAction(
                              () =>
                                api.partnerSetStage(
                                  h.id,
                                  h.status === 'Reuse/Recycling' ? 'Completed' : 'Reuse/Recycling'
                                ),
                              `Stage updated for ${h.tracking_id}`
                            )
                          }
                        >
                          {h.status === 'Reuse/Recycling' ? 'Mark Completed' : 'Start Reuse/Recycling'}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      <div className="panel">
        <div className="row" style={{ marginBottom: 6 }}>
          <h3 style={{ margin: 0 }}>
            <Lock size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5, color: '#286b4c' }} />
            Application Security & Privacy Policy
          </h3>
          <span className="pill">Verified</span>
        </div>
        <small style={{ display: 'block', marginBottom: 6 }}>
          • <b>Password Security:</b> Salted <code>scrypt</code> cryptographic hashing.
        </small>
        <small style={{ display: 'block', marginBottom: 6 }}>
          • <b>Data Encryption:</b> AES-256-GCM encryption at rest for personal contact info + TLS/HTTPS support.
        </small>
        <small style={{ display: 'block', marginBottom: 6 }}>
          • <b>Zero-PII QR Codes:</b> QR codes contain only anonymous tracking IDs, never personal data.
        </small>
        <small style={{ display: 'block', marginBottom: 8 }}>
          • <b>RBAC & Deletion:</b> Strict Citizen, NGO, and Recycler roles with instant self-service data deletion.
        </small>
        <button type="button" className="secondary sm" onClick={onOpenShield}>
          <ShieldCheck size={14} /> Open Privacy Control Centre
        </button>
      </div>

      <div className="panel">
        <div className="row" style={{ marginBottom: 6 }}>
          <h3 style={{ margin: 0 }}>
            <Smartphone size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5, color: '#286b4c' }} />
            Install & Run on Phone
          </h3>
          <span className="pill">{isNativeApp() ? 'Android APK' : 'PWA + APK'}</span>
        </div>

        {installPrompt && (
          <button type="button" className="full" onClick={onInstallApp} style={{ marginBottom: 10 }}>
            <Download size={15} /> Install App to Phone Home Screen
          </button>
        )}

        {netInfo?.lanUrls?.[0] && !isNativeApp() && (
          <div className="row" style={{ alignItems: 'center', marginBottom: 10 }}>
            <div style={{ flexShrink: 0 }}>
              <QrCodeSvg value={netInfo.lanUrls[0]} size={82} title="Scan to open on phone" />
            </div>
            <div style={{ flex: 1 }}>
              <strong style={{ fontSize: 13 }}>Scan with Phone Camera (Same Wi-Fi)</strong>
              <small style={{ display: 'block', wordBreak: 'break-all', marginTop: 3 }}>
                {netInfo.lanUrls[0]}
              </small>
              <small>Then tap &ldquo;Add to Home screen&rdquo; or &ldquo;Install App&rdquo;.</small>
            </div>
          </div>
        )}

        <a
          className="link-inline"
          href="https://github.com/siriydeepak/dtl/releases/latest"
          target="_blank"
          rel="noreferrer"
          style={{ marginBottom: 10 }}
        >
          <Download size={14} /> Download Android APK (GitHub Releases)
        </a>

        <label className="field-label" style={{ marginTop: 8 }}>
          Backend API Server URL (for Android APK)
        </label>
        <div className="row" style={{ gap: 8 }}>
          <input
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder="https://e-waste-saathi.onrender.com"
            style={{ margin: 0, flex: 1 }}
          />
          <button
            type="button"
            className="secondary sm"
            onClick={() => {
              setApiBase(serverUrl);
              onToast('Server URL saved! Reloading...');
              onRefresh();
            }}
          >
            Save
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="row" style={{ marginBottom: 4 }}>
          <h3 style={{ margin: 0 }}>
            <Database size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5, color: '#286b4c' }} />
            E-Waste Saathi · RVCE ADTL
          </h3>
          <span className="pill">SQLite Live</span>
        </div>
        <small>
          Applied Design Thinking Lab (CS238DL), Dept. of AI & ML, RV College of Engineering.
        </small>
      </div>
    </div>
  );
}
