import { useState } from 'react';
import { MapPin, Navigation, X } from 'lucide-react';
import { LOCALITIES } from '../lib/constants';

export default function LocationModal({ current, onSave, onClose }) {
  const [city, setCity] = useState(current || '');
  const [locating, setLocating] = useState(false);

  function detectLocation() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(3);
        const lon = pos.coords.longitude.toFixed(3);
        setCity(`Bengaluru (${lat}, ${lon})`);
        setLocating(false);
      },
      () => {
        setCity('Bengaluru, Jayanagar');
        setLocating(false);
      },
      { timeout: 5000 }
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>
            <MapPin size={19} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Set your locality
          </h2>
          <button className="ghost" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p className="muted">
          We match nearby verified recyclers, repair shops, NGOs, and collection vans to your area.
        </p>

        <div className="chip-row" style={{ marginTop: 10 }}>
          {LOCALITIES.map((loc) => (
            <button
              key={loc}
              type="button"
              className={`chip ${city === loc ? 'active' : ''}`}
              onClick={() => setCity(loc)}
            >
              {loc}
            </button>
          ))}
        </div>

        <label className="field-label">City / locality</label>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. Bengaluru, Jayanagar"
        />

        <button
          type="button"
          className="secondary full"
          onClick={detectLocation}
          disabled={locating}
        >
          <Navigation size={15} />
          {locating ? 'Detecting GPS...' : 'Use current GPS location'}
        </button>

        <button
          type="button"
          className="full"
          onClick={() => onSave(city.trim() || 'Bengaluru, Jayanagar')}
        >
          Save location
        </button>
      </div>
    </div>
  );
}
