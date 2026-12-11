import { Gift, Home, LayoutGrid, QrCode, ShieldCheck } from 'lucide-react';

const TABS = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'shield', label: 'Privacy', Icon: ShieldCheck },
  { id: 'dispose', label: 'Dispose', Icon: LayoutGrid },
  { id: 'activity', label: 'Track', Icon: QrCode },
  { id: 'rewards', label: 'Rewards', Icon: Gift },
];

export default function BottomNav({ activeTab, onChange }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          className={`nav-btn ${activeTab === id ? 'active' : ''}`}
          onClick={() => onChange(id)}
        >
          <Icon size={20} strokeWidth={activeTab === id ? 2.1 : 1.7} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
