import { useState } from 'react';
import { Building2, Recycle, ShieldCheck, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';

export default function AuthModal({ onSuccess, onClose }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('Bengaluru, Jayanagar');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, phone, password, location });
      onSuccess(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRoleDemo(role) {
    setError('');
    setLoading(true);
    try {
      const res = await api.demoLogin(role);
      onSuccess(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>
            <ShieldCheck size={20} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Sign in · Role-Based Access
          </h2>
          <button className="ghost" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p className="muted">
          Test standard Citizen, NGO Partner, or Authorized Recycler roles, or create your own account.
        </p>

        <div className="panel">
          <span className="eyebrow">One-tap Role Demo (RBAC)</span>
          <div className="row-wrap">
            <button type="button" className="secondary sm" onClick={() => handleRoleDemo('user')} disabled={loading}>
              <Sparkles size={13} /> Citizen User
            </button>
            <button type="button" className="secondary sm" onClick={() => handleRoleDemo('ngo')} disabled={loading}>
              <Building2 size={13} /> NGO Partner
            </button>
            <button type="button" className="secondary sm" onClick={() => handleRoleDemo('recycler')} disabled={loading}>
              <Recycle size={13} /> Recycling Partner
            </button>
          </div>
        </div>

        <div className="chip-row">
          <button
            type="button"
            className={`chip ${mode === 'login' ? 'active' : ''}`}
            onClick={() => setMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`chip ${mode === 'register' ? 'active' : ''}`}
            onClick={() => setMode('register')}
          >
            Create Account
          </button>
        </div>

        {error && <div className="notice">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <label className="field-label">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </>
          )}

          <label className="field-label">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />

          <label className="field-label">Password</label>
          <input
            type="password"
            required
            minLength={4}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 4 characters"
          />

          {mode === 'register' && (
            <>
              <label className="field-label">Phone (optional · AES-256 encrypted)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98..."
              />
              <label className="field-label">Locality</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Bengaluru, Jayanagar"
              />
            </>
          )}

          <button type="submit" className="full" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
