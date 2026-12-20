import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { store } from '@/lib/store';
import { formatValue } from '@/lib/format';
import PrintButton from '@/components/PrintButton';

export const metadata = { title: 'Record' };
export const dynamic = 'force-dynamic';

export default async function RecordPage({ params }: { params: Promise<{ id: string; ref: string }> }) {
  const user = await requireUser();
  const { id, ref } = await params;
  const calc = await store.getCalculator(id);
  if (!calc || calc.ownerId !== user.id) notFound();
  const run = await store.getRun(id, Number(ref));
  if (!run) notFound();
  const version = await store.getVersion(run.versionId);
  const cfg = version?.config;
  return (
    <div className="wrap stack" style={{ paddingTop: '1.5rem', paddingBottom: '6rem', maxWidth: '40rem' }}>
      <p className="no-print"><Link href={`/app/c/${id}/records`}>← Records</Link></p>
      <h1>{calc.title}</h1>
      <p className="muted">Reference #{run.referenceNo} · {new Date(run.createdAt).toLocaleString()}</p>
      {(run.contactName || run.contactPhone || run.contactEmail) && (
        <div className="card">
          <h2>Who</h2>
          <p>{run.contactName}</p>
          {run.contactPhone && <p>{run.contactPhone}</p>}
          {run.contactEmail && <p>{run.contactEmail}</p>}
          {run.note && <p className="muted">Note: {run.note}</p>}
        </div>
      )}
      <div className="card stack">
        <h2>What was entered</h2>
        <table className="t"><tbody>
          {(cfg?.inputs.filter((i) => i.enabled) ?? []).map((i) => (
            <tr key={i.id}><th scope="row" style={{ fontWeight: 500 }}>{i.label}</th><td>{String(run.inputs[i.id] ?? '')}{i.unit ? ` ${i.unit}` : i.type === 'percent' ? '%' : ''}</td></tr>
          ))}
        </tbody></table>
        <h2>Results</h2>
        <table className="t"><tbody>
          {(cfg?.outputs.filter((o) => o.enabled) ?? []).map((o) => {
            const v = run.outputs[o.id];
            const display = v === null || v === undefined ? 'Not available' : formatValue(v as number | string | boolean, o.format);
            return <tr key={o.id}><th scope="row" style={{ fontWeight: o.main ? 700 : 500 }}>{o.label}</th><td style={{ fontWeight: o.main ? 700 : 400 }}>{display}</td></tr>;
          })}
        </tbody></table>
      </div>
      <PrintButton />
    </div>
  );
}
