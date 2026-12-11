import { useState } from 'react';
import { Bot, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';

const QUICK_PROMPTS = [
  'What should I do with my old laptop?',
  'How do I wipe my iPhone before donating?',
  'My phone has a swollen battery, what do I do?',
  'Should I repair or recycle a slow Android phone?',
];

export default function SaathiAiModal({ location, onClose, onAction }) {
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      text: 'Hi! I am **Saathi AI**. Ask me whether to Repair, Reuse, Donate, or Recycle any device — or ask for Android, iPhone, or Laptop data-wiping instructions.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendPrompt(text) {
    const q = (text ?? input).trim();
    if (!q || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await api.aiChat({ message: q, locality: location });
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: res.reply,
          privacyTips: res.privacyTips,
          actions: res.actions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'ai', text: `Sorry: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 10 }}>
          <div className="row" style={{ gap: 8 }}>
            <span className="tile-icon" style={{ background: '#e3efe1', width: 34, height: 34 }}>
              <Bot size={18} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>Saathi AI Assistant</h2>
              <small>Smart disposal & privacy advisor</small>
            </div>
          </div>
          <button className="ghost" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="chip-row">
          {QUICK_PROMPTS.map((q) => (
            <button key={q} type="button" className="chip" onClick={() => sendPrompt(q)}>
              <Sparkles size={11} /> {q}
            </button>
          ))}
        </div>

        <div style={{ maxHeight: '42dvh', overflowY: 'auto', marginBottom: 10 }}>
          {messages.map((m, idx) => (
            <div key={idx} className={`chat-bubble ${m.role}`}>
              <div>{m.text.replace(/\*\*/g, '')}</div>
              {m.privacyTips?.length > 0 && (
                <div
                  style={{
                    marginTop: 8,
                    padding: 9,
                    borderRadius: 10,
                    background: '#f3f8f2',
                    border: '1px solid #d7e5d9',
                    fontSize: 12,
                  }}
                >
                  <strong style={{ display: 'block', marginBottom: 4 }}>
                    <ShieldCheck size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                    Personalized Privacy Steps:
                  </strong>
                  {m.privacyTips.map((tip) => (
                    <div key={tip} style={{ marginBottom: 3 }}>
                      • {tip}
                    </div>
                  ))}
                </div>
              )}
              {m.actions?.length > 0 && (
                <div className="row-wrap" style={{ marginTop: 8 }}>
                  {m.actions.map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      className="sm"
                      onClick={() => onAction(act)}
                    >
                      {act.label} →
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && <div className="chat-bubble ai">Thinking...</div>}
        </div>

        <form
          className="row"
          style={{ gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt();
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your old phone, laptop, battery..."
            style={{ margin: 0, flex: 1 }}
          />
          <button type="submit" disabled={loading || !input.trim()} style={{ padding: '11px 14px' }}>
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
