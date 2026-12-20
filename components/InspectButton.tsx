'use client';
import { useEffect, useState } from 'react';
import SheetPicker from './SheetPicker';

type Props = { calculatorId: string; versionId: string; inputCells: string[]; outputs: Array<{ label: string; cell: string }> };

/** Read-only formula inspector for owners and admins: see every formula and trace a result back to its inputs. */
export default function InspectButton({ calculatorId, versionId, inputCells, outputs }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  return (
    <>
      <button type="button" className="btn btn-icon" data-tour="m-inspect" onClick={() => setOpen(true)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5M8.5 11h5M11 8.5v5" /></svg>
        Inspect formulas
      </button>
      {open && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label="Inspect formulas" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="modal">
            <SheetPicker readOnly calculatorId={calculatorId} versionId={versionId} inputCells={new Set(inputCells)} outputCells={new Set(outputs.map((o) => o.cell))} jump={outputs} startCell={outputs.find(() => true)?.cell} onClose={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
