import { useState } from 'react';
import { httpClient } from '@wix/essentials';
import { validateRecipientEmail } from '../../lib/validation';

interface SendCardModalProps {
  cardId: string;
  onClose: () => void;
  onSent: (result: {
    cardUrl?: string;
    automationTriggered?: boolean;
    note?: string;
  }) => void;
}

async function postSendCard(body: Record<string, unknown>): Promise<Response> {
  const url = `${window.location.origin}/api/send-card`;
  try {
    return await httpClient.fetchWithAuth(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    console.warn('[SendCardModal] fetchWithAuth failed, retrying with credentials', err);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body),
    });
  }
}

export default function SendCardModal({ cardId, onClose, onSent }: SendCardModalProps) {
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<{
    cardUrl?: string;
    automationTriggered?: boolean;
    note?: string;
  } | null>(null);

  const handleSend = async () => {
    if (!firstName.trim()) {
      setError('Please enter the recipient’s first name.');
      return;
    }

    const validationError = validateRecipientEmail(email);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSending(true);
    setError('');

    try {
      const res = await postSendCard({
        cardId,
        recipientFirstName: firstName.trim(),
        recipientEmail: email.trim().toLowerCase(),
        personalMessage: message,
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const text = await res.text();
        const looksLikeWixPlatform =
          text.includes('wixErrorPagesApp') || text.includes('errorCode');
        setError(
          looksLikeWixPlatform
            ? `Platform auth error (HTTP ${res.status}). Try signing out and back in on this exact site URL.`
            : `Unexpected response (HTTP ${res.status}).`,
        );
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || data.detail || 'Failed to send card.');
        return;
      }

      const result = {
        cardUrl: data.cardUrl as string | undefined,
        automationTriggered: Boolean(data.automationTriggered),
        note: data.automationError as string | undefined,
      };
      setSuccess(result);
      onSent(result);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
      }}
      onClick={onClose}
    >
      <div
        className="retro-panel"
        style={{ width: 'min(420px, 90vw)', padding: 0, position: 'relative' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: 10,
            right: 14,
            border: 'none',
            background: 'transparent',
            fontSize: '1.1rem',
            color: '#666',
            cursor: 'pointer',
            lineHeight: 1,
          }}
        >
          ✕
        </button>
        <div className="retro-panel-header" style={{ fontSize: '1.35rem', borderBottom: '1px solid #e5e5e5' }}>
          Send
        </div>
        <div style={{ padding: '1.25rem' }}>
          {success ? (
            <div style={{ textAlign: 'center', padding: '0.5rem 0.5rem 0.25rem' }}>
              <p
                style={{
                  fontWeight: 700,
                  fontSize: '1.1rem',
                  color: success.automationTriggered ? '#3d8b3d' : '#b36b00',
                }}
              >
                {success.automationTriggered
                  ? 'Card sent!'
                  : 'Card saved — notification not triggered'}
              </p>
              {success.cardUrl && (
                <p style={{ fontSize: '0.8rem', color: '#555', wordBreak: 'break-all' }}>
                  Share link: {success.cardUrl}
                </p>
              )}
              {!success.automationTriggered && success.note && (
                <p style={{ fontSize: '0.8rem', color: '#666', marginTop: '0.5rem' }}>
                  {success.note}
                </p>
              )}
              <button
                className="retro-btn retro-btn-sm retro-btn-blue"
                style={{ marginTop: '1rem', minWidth: 120 }}
                onClick={onClose}
              >
                Close
              </button>
            </div>
          ) : (
            <>
              <p style={{ fontSize: '0.9rem', marginBottom: '1rem', color: '#555' }}>
                Send your card to a Wix colleague (@wix.com only)
              </p>
              <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
                First Name
                <input
                  type="text"
                  placeholder="Alex"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  style={{
                    width: '100%',
                    marginTop: '0.25rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 999,
                    border: '1px solid var(--flash-blue)',
                  }}
                />
              </label>
              <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
                Recipient Email
                <input
                  type="email"
                  placeholder="colleague@wix.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    width: '100%',
                    marginTop: '0.25rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 999,
                    border: '1px solid var(--flash-blue)',
                  }}
                />
              </label>
              <label style={{ display: 'block', marginBottom: '1rem', fontSize: '0.85rem' }}>
                Personal Message (optional)
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={3}
                  placeholder="Hey! Check out this card I made for you..."
                  style={{
                    width: '100%',
                    marginTop: '0.25rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 12,
                    border: '1px solid #ccc',
                    resize: 'vertical',
                    fontFamily: 'Arial, Helvetica, sans-serif',
                  }}
                />
              </label>
              {error && (
                <p
                  style={{
                    color: '#c62828',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    marginBottom: '0.75rem',
                  }}
                >
                  {error}
                </p>
              )}
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button className="retro-btn retro-btn-sm" onClick={onClose}>
                  Cancel
                </button>
                <button
                  className="retro-btn retro-btn-sm retro-btn-orange"
                  onClick={handleSend}
                  disabled={sending}
                >
                  {sending ? 'Sending...' : 'Send Card'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
