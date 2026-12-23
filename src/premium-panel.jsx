import React, { useState } from 'react';
import { QUOTA_NOTE } from './letter-quota.js';
import { redeemBackupCode } from './premium.js';

const MUTED = 'var(--pp-muted, #5C564C)';
const INK = 'var(--pp-ink, #2A241C)';
const SAGE = 'var(--pp-sage, #3D5C45)';
const BORDER = 'var(--pp-border, #8A7B68)';
const PAPER = 'var(--pp-paper, #FFFDF8)';

export function QuotaNote({ visible }) {
  if (!visible) return null;
  return (
    <div
      role="status"
      style={{
        margin: '0 0 12px',
        padding: '12px 14px',
        borderRadius: '12px',
        background: PAPER,
        border: `1px solid ${BORDER}`,
        color: INK,
        fontSize: '14px',
        lineHeight: 1.5,
      }}
    >
      {QUOTA_NOTE}
    </div>
  );
}

export function BackupCodeForm({ onUnlocked }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await redeemBackupCode(code);
      setCode('');
      if (onUnlocked) await onUnlocked();
    } catch (err) {
      setError(err.message || 'Could not use this backup code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} style={{ marginTop: '10px' }}>
      <label style={{ display: 'block', fontSize: '13px', color: MUTED, marginBottom: '6px' }}>
        Premium backup code from As You Go
      </label>
      <div style={{ display: 'flex', gap: '8px' }}>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="XXXX-XXXX"
          style={{
            flex: 1,
            minHeight: '44px',
            padding: '8px 10px',
            border: `1px solid ${BORDER}`,
            borderRadius: '10px',
            font: 'inherit',
            color: INK,
            background: PAPER,
          }}
        />
        <button
          type="submit"
          disabled={busy || !code.trim()}
          style={{
            minHeight: '44px',
            padding: '8px 14px',
            border: 'none',
            borderRadius: '10px',
            background: SAGE,
            color: '#fff',
            font: 'inherit',
            fontWeight: 600,
            cursor: busy ? 'wait' : 'pointer',
          }}
        >
          {busy ? 'Checking…' : 'Unlock'}
        </button>
      </div>
      {error && (
        <div style={{ marginTop: '6px', fontSize: '13px', color: '#8A3B2A' }}>{error}</div>
      )}
    </form>
  );
}
