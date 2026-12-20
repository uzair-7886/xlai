'use client';
import { useEffect, useRef, useState } from 'react';
import { LogoMark } from './Logo';

// Recorded from the real app by scripts/record-demo.mjs (re-run it after UI changes).
const SRC = '/demo/xlai-demo.webm';

export function DemoButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-tour="demo" className="btn btn-icon" onClick={() => setOpen(true)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M10 8.5 L16 12 L10 15.5 Z" fill="currentColor" /></svg>
        Watch demo
      </button>
      {open && <DemoPlayer onClose={() => setOpen(false)} />}
    </>
  );
}

function DemoPlayer({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [len, setLen] = useState('');

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label="How to use xlai" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal demo">
        <div className="demo-bar">
          <span className="row" style={{ gap: '.5rem' }}><LogoMark size={22} /><strong>How to use xlai</strong>{len && <span className="muted" style={{ fontSize: '.85rem' }}>{len}</span>}</span>
          <button type="button" className="iconbtn" onClick={onClose} aria-label="Close demo">✕</button>
        </div>
        {failed ? (
          <p className="notice block" style={{ margin: '1rem' }}>The demo video could not be loaded. Please try again later.</p>
        ) : (
          <video ref={ref} src={SRC} controls autoPlay playsInline preload="auto" onError={() => setFailed(true)} onLoadedMetadata={(e) => { const t = Math.round(e.currentTarget.duration); if (Number.isFinite(t)) setLen(`${Math.floor(t / 60)} min ${t % 60} s`); }} style={{ display: 'block', width: '100%', background: '#000', aspectRatio: '16 / 9' }}>
            <track kind="captions" />
          </video>
        )}
        <div className="demo-caption" style={{ paddingBottom: '1rem' }}>
          <p className="muted">Sign in, upload your Excel, check what we found, change a rate, inspect the formulas, try it, go live, share it, and see every saved result.</p>
        </div>
      </div>
    </div>
  );
}
