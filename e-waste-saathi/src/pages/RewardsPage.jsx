import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Gift, Leaf, Lock, Ticket } from 'lucide-react';
import { api } from '../lib/api';

export default function RewardsPage({ user, onRequireAuth, onUserUpdate, onToast }) {
  const [data, setData] = useState(null);
  const [busyId, setBusyId] = useState(null);

  function load() {
    if (!user) return;
    api.getRewards().then(setData).catch(() => {});
  }

  useEffect(() => {
    load();
  }, [user]);

  async function handleRedeem(voucher) {
    if (!user) return onRequireAuth();
    setBusyId(voucher.id);
    try {
      const res = await api.redeemVoucher(voucher.id);
      onUserUpdate(res.user);
      onToast(`Redeemed! Code: ${res.redemption.coupon_code}`);
      load();
    } catch (err) {
      onToast(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const points = data?.eco_points ?? user?.eco_points ?? 0;
  const tier =
    points >= 300 ? 'Circular Champion' : points >= 150 ? 'Green Guardian' : 'Eco Starter';

  return (
    <div>
      <h2>Eco Rewards & Impact</h2>

      <div className="hero" style={{ marginTop: 10 }}>
        <div className="row">
          <span className="eyebrow" style={{ color: '#d7e7d8', margin: 0 }}>
            Your verified balance
          </span>
          <span className="pill" style={{ background: '#d3ec9e', color: '#143b29' }}>
            <Award size={12} /> {tier}
          </span>
        </div>
        <h1 style={{ fontSize: 42, marginTop: 8, marginBottom: 4 }}>{points} pts</h1>
        <p style={{ marginBottom: 0 }}>
          Earned from verified donations, recycling drops, smart bins & repairs.
        </p>
        <span className="leaf-bg">
          <Leaf size={90} strokeWidth={0.9} />
        </span>
      </div>

      {!user ? (
        <div className="panel" style={{ textAlign: 'center' }}>
          <p className="muted">Sign in to view your SQLite rewards, impact, and achievement badges.</p>
          <button className="full" onClick={onRequireAuth}>
            Sign In / Demo Account
          </button>
        </div>
      ) : (
        <>
          <div className="row" style={{ gap: 8, marginBottom: 10 }}>
            <div className="stat-box">
              <b>{data?.stats?.total_actions ?? 0}</b>
              <small>Devices handled</small>
            </div>
            <div className="stat-box">
              <b>{Number(data?.stats?.total_kg || 0).toFixed(1)} kg</b>
              <small>E-waste diverted</small>
            </div>
            <div className="stat-box">
              <b>{Number(data?.stats?.total_co2 || 0).toFixed(1)} kg</b>
              <small>CO₂ avoided</small>
            </div>
          </div>

          <div className="panel">
            <h3 style={{ marginBottom: 8 }}>Responsible Outcomes Breakdown</h3>
            <div className="row-wrap">
              <span className="pill">Recycled: {data?.stats?.recycled_count ?? 0}</span>
              <span className="pill blue">Donated: {data?.stats?.donated_count ?? 0}</span>
              <span className="pill amber">Reused / Repaired: {data?.stats?.reused_repaired_count ?? 0}</span>
            </div>
          </div>

          <h3 style={{ marginTop: 16 }}>Achievement Badges</h3>
          <div className="badge-grid">
            {(data?.badges || []).map((b) => (
              <div key={b.id} className={`badge-card ${b.unlocked ? '' : 'locked'}`}>
                <div className="row" style={{ marginBottom: 5 }}>
                  <Award size={18} color={b.unlocked ? '#1d6243' : '#6c7c73'} />
                  {b.unlocked ? <CheckCircle2 size={15} color="#1d6243" /> : <Lock size={14} />}
                </div>
                <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 3 }}>
                  {b.title}
                </strong>
                <small style={{ fontSize: 11.5 }}>{b.desc}</small>
              </div>
            ))}
          </div>

          <h3>Redeem Incentives</h3>
          {(data?.vouchers || []).map((v) => (
            <div key={v.id} className="panel">
              <div className="row">
                <strong>
                  <Gift size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5, color: '#286b4c' }} />
                  {v.title}
                </strong>
                <span className="pill dark">{v.points_cost} pts</span>
              </div>
              <small style={{ display: 'block', margin: '4px 0 8px' }}>
                {v.partner} · {v.description}
              </small>
              <button
                className="secondary sm"
                disabled={points < v.points_cost || busyId === v.id}
                onClick={() => handleRedeem(v)}
              >
                {busyId === v.id
                  ? 'Redeeming...'
                  : points < v.points_cost
                  ? `Need ${v.points_cost - points} more pts`
                  : 'Redeem Voucher'}
              </button>
            </div>
          ))}

          {data?.redemptions?.length > 0 && (
            <>
              <h3 style={{ marginTop: 18 }}>My Redeemed Coupons</h3>
              {data.redemptions.map((r) => (
                <div key={r.id} className="panel highlight">
                  <div className="row">
                    <strong>
                      <Ticket size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                      {r.title}
                    </strong>
                    <span className="pill dark">{r.coupon_code}</span>
                  </div>
                  <small>
                    {r.partner} · Spent {r.points_spent} pts
                  </small>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
