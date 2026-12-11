import { useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { PRIVACY_ITEMS } from '../lib/constants';

export default function PrivacyChecklistModal({ onClose }) {
  const [checks, setChecks] = useState([false, false, false, false]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>
            <ShieldCheck size={20} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Data Privacy Guidance
          </h2>
          <button className="ghost" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p className="muted">
          Protect personal files, banking apps, and accounts before repair, donation, resale, or recycling.
        </p>

        <div className="panel">
          {PRIVACY_ITEMS.map((item, i) => (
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

        <div className="notice">
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <span>
            Never open or puncture swollen or damaged lithium batteries. Hand them directly to an authorized specialist.
          </span>
        </div>

        <button className="full" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
