import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, MapPin, Phone, Star, X } from 'lucide-react';
import { api } from '../lib/api';
import { mapsSearchUrl } from '../lib/constants';

export default function PartnerDetailModal({
  partner,
  user,
  onClose,
  onRequireAuth,
  onReviewed,
  onToast,
}) {
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!partner) return;
    api
      .getProviderReviews(partner.id)
      .then((res) => setReviews(res.reviews || []))
      .catch(() => setReviews([]));
  }, [partner]);

  if (!partner) return null;

  async function submitReview(e) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.addProviderReview(partner.id, { rating, comment });
      setReviews(res.reviews || []);
      setComment('');
      onToast('Thanks for your partner feedback!');
      onReviewed(partner.id, res.new_rating);
    } catch (err) {
      onToast(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 8 }}>
          <div>
            <span className={`pill ${partner.verified ? '' : 'red'}`}>
              {partner.verified ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              {partner.verification_badge || (partner.verified ? 'Verified Partner' : 'Unverified Listing')}
            </span>
            <h2 style={{ margin: '6px 0 0' }}>{partner.name}</h2>
          </div>
          <button className="ghost" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {!partner.verified && (
          <div className="notice">
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span>
              <strong>Unverified Community Listing:</strong> Authorization documents are not verified by E-Waste Saathi. Complete full data erasure before any handover.
            </span>
          </div>
        )}

        <div className="panel">
          <p style={{ fontSize: 13.5, marginBottom: 8 }}>{partner.description}</p>
          <small style={{ display: 'block', marginBottom: 4 }}>
            <strong>Address:</strong> {partner.address} ({partner.locality})
          </small>
          <small style={{ display: 'block', marginBottom: 4 }}>
            <strong>Accepted Devices:</strong> {partner.accepted_devices}
          </small>
          <small style={{ display: 'block', marginBottom: 8 }}>
            <strong>Hours:</strong> {partner.hours} · <Phone size={11} /> {partner.phone}
          </small>
          <div className="row">
            <span className="pill">
              <Star size={12} /> {partner.rating} ({reviews.length} reviews)
            </span>
            <a
              className="link-inline"
              href={mapsSearchUrl(partner.name, partner.locality)}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin size={14} /> Open in Google Maps
            </a>
          </div>
        </div>

        <h3>User Ratings & Feedback</h3>
        <form className="panel" onSubmit={submitReview}>
          <label className="field-label">Rate this partner</label>
          <div className="chip-row" style={{ marginTop: 6 }}>
            {[5, 4, 3, 2, 1].map((r) => (
              <button
                key={r}
                type="button"
                className={`chip ${rating === r ? 'active' : ''}`}
                onClick={() => setRating(r)}
              >
                {r} ★
              </button>
            ))}
          </div>
          <input
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your handover or privacy experience..."
          />
          <button type="submit" className="sm full" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>

        {reviews.length === 0 ? (
          <small>No reviews yet — be the first to rate this partner.</small>
        ) : (
          reviews.map((rev) => (
            <div key={rev.id} className="panel">
              <div className="row">
                <strong>{rev.user_name}</strong>
                <span className="pill">{rev.rating} ★</span>
              </div>
              <p className="muted" style={{ marginTop: 4, marginBottom: 0 }}>
                {rev.comment}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
