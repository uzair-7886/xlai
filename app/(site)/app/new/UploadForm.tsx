'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Finding = { severity: string; message: string; where?: string };
const STEPS = ['Reading your file…', 'Checking formulas…', 'Comparing with Excel…', 'Finding your boxes and results…'];

export default function UploadForm({ calculatorId, compact }: { calculatorId?: string; compact?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [findings, setFindings] = useState<Finding[]>([]);
  const [drag, setDrag] = useState(false);

  async function upload(file: File) {
    setError('');
    setFindings([]);
    if (!/\.(xlsx|xlsm)$/i.test(file.name)) {
      setError('Please choose an Excel file ending in .xlsx. If yours is .xls, open it in Excel and choose File, Save As, Excel Workbook (.xlsx).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('That file is bigger than 5 MB. Please contact us and we will help.');
      return;
    }
    setBusy(true);
    setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1200);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(calculatorId ? `/api/calculators/${calculatorId}/versions` : '/api/calculators', { method: 'POST', body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(j.error ?? 'The upload did not work. Please try again.');
        return;
      }
      if (j.status === 'failed') {
        setError(j.error ?? 'We could not read this file.');
        setFindings(j.findings ?? []);
        return;
      }
      router.push(`/app/c/${j.calculatorId}/review?version=${j.versionId}`);
    } catch {
      setError('We could not reach the server. Please check your internet and try again.');
    } finally {
      clearInterval(timer);
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div
        className={'dropzone' + (compact ? ' compact' : '') + (drag ? ' over' : '')}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files[0];
          if (f) void upload(f);
        }}
      >
        <svg className="dz-icon" width="36" height="36" viewBox="0 0 64 64" aria-hidden><path d="M32 44 V16 M20 27 L32 15 L44 27 M12 44 v6 a4 4 0 0 0 4 4 h32 a4 4 0 0 0 4 -4 v-6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <div className="dz-text">
          <p style={{ fontWeight: 600 }}>{busy ? STEPS[step] : compact ? 'Upload a new version' : 'Drop your Excel file here'}</p>
          <p className="hint">{compact ? 'Drop a .xlsx here or browse. Max 5 MB.' : '.xlsx up to 5 MB. Macros are ignored.'}</p>
        </div>
        <button type="button" className={'btn ' + (compact ? '' : 'btn-primary')} disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Working…' : 'Browse files'}</button>
        <input
          ref={input}
          type="file"
          hidden
          accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = '';
          }}
        />
      </div>
      {error && (
        <div className="notice block stack" role="alert">
          <p className="err">{error}</p>
          {findings.filter((f) => f.severity === 'block').map((f, i) => <p key={i}>{f.message}{f.where ? ` (${f.where})` : ''}</p>)}
          <p>You can send the file to us with the <strong>Need help?</strong> button, and we will fix it for you.</p>
        </div>
      )}
    </div>
  );
}
