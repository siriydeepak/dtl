import { Leaf, MapPin, User } from 'lucide-react';

export default function Header({ user, location, onOpenLocation, onOpenAuth }) {
  return (
    <header className="app-header">
      <div className="brand">
        <Leaf size={24} strokeWidth={1.85} />
        <span>
          E-Waste <b>Saathi</b>
        </span>
      </div>

      <div className="row" style={{ gap: 6, maxWidth: '58%' }}>
        <button className="loc-btn" onClick={onOpenLocation} title="Change location">
          <MapPin size={14} />
          <span>{location || 'Set location'}</span>
        </button>
        <button
          className="secondary sm"
          onClick={onOpenAuth}
          title={user ? user.name : 'Sign in'}
          style={{ borderRadius: 99, padding: '7px 10px' }}
        >
          <User size={14} />
        </button>
      </div>
    </header>
  );
}
