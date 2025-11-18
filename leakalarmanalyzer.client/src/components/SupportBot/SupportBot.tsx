import React, { useState, useRef, useEffect } from 'react';

const SupportBot: React.FC = () => {
  // Toggle visibility via env var: set VITE_SUPPORT_BOT=true to show
  const isEnabled = String((import.meta as any)?.env?.VITE_SUPPORT_BOT ?? 'false') === 'true';
  if (!isEnabled) return null;
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      {/* Floating container with pulse animation */}
      <div style={{ position: 'fixed', right: 18, bottom: 22, width: 56, height: 56, zIndex: 9999 }}>
        <span
          aria-hidden
          style={{
            position: 'absolute', inset: 0, borderRadius: 999,
            background: '#22c55e22',
            animation: 'botPulse 2s ease-out infinite',
            pointerEvents: 'none'
          }}
        />
        <span
          aria-hidden
          style={{
            position: 'absolute', inset: 0, borderRadius: 999,
            background: '#22c55e18',
            animation: 'botPulse 2s .6s ease-out infinite',
            pointerEvents: 'none'
          }}
        />
        <style>
          {`@keyframes botPulse{0%{transform:scale(1);opacity:.35}60%{transform:scale(1.9);opacity:0}100%{opacity:0}}`}
        </style>
        <button
          aria-label="Open Midstream AI Assistant"
          onClick={() => setOpen((v) => !v)}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          style={{
            position: 'relative',
            width: 56,
            height: 56,
            borderRadius: 999,
            border: '1px solid #e5e7eb',
            background: '#ffffff',
            color: '#111',
            boxShadow: '0 8px 24px rgba(0,0,0,.18)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: 1,
            transform: hover ? 'scale(1.06)' : 'scale(1)',
            transition: 'transform .15s ease'
          }}
        >
          <img src="/MAIwebLogo.svg" alt="AI" width={28} height={28} style={{ display: 'block' }} />
        </button>
      </div>

      <div
        ref={panelRef}
        role="dialog"
        aria-label="Midstream AI Assistant"
        style={{
          position: 'fixed',
          right: 18,
          bottom: 86,
          width: 360,
          maxWidth: 'calc(100vw - 36px)',
          height: open ? 420 : 0,
          overflow: 'hidden',
          background: '#0b1020',
          border: '1px solid #1f2937',
          borderRadius: 12,
          boxShadow: '0 16px 32px rgba(0,0,0,.45)',
          transition: 'height .25s ease',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ padding: '10px 12px', borderBottom: '1px solid #1f2937', display: 'flex', alignItems: 'center', gap: 8, background: 'linear-gradient(180deg,#0f172a,#0b1220)' }}>
          <img src="/MAIwebLogo.svg" alt="MidstreamAI" width={22} height={14} style={{ display: 'block' }} />
          <div style={{ fontWeight: 700, color: '#e5e7eb' }}>MidstreamAI Assistant</div>
          <div style={{ marginLeft: 'auto', color: '#94a3b8', fontSize: 12 }}>beta</div>
        </div>
        <div style={{ position: 'relative', flex: 1, padding: 12, overflow: 'auto', fontSize: 13, color: '#d1d5db' }}>
          <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(60% 45% at 50% 28%, rgba(59,130,246,0.18) 0%, rgba(59,130,246,0.08) 35%, rgba(0,0,0,0) 70%)' }} />
          <p style={{ margin: 0, position: 'relative' }}>How can I help? Ask about leak analysis, grid data, or report generation.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
          style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid #1f2937', background: '#0b1020' }}
        >
          <input
            type="text"
            placeholder="Type a question..."
            aria-label="Support message"
            style={{
              flex: 1,
              height: 36,
              borderRadius: 8,
              border: '1px solid #1f2937',
              background: '#0f172a',
              color: '#e5e7eb',
              padding: '0 10px',
              fontSize: 13,
            }}
          />
          <button
            type="submit"
            style={{
              height: 36,
              padding: '0 12px',
              borderRadius: 8,
              border: '1px solid #10b981',
              background: 'linear-gradient(135deg, #22c55e, #16a34a)',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Send
          </button>
        </form>
      </div>
    </>
  );
};

export default SupportBot;

