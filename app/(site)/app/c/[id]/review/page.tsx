import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { store } from '@/lib/store';
import Wizard from '@/components/Wizard';

export const metadata = { title: 'Check your tool' };
export const dynamic = 'force-dynamic';

export default async function Review({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const { version: vid } = await searchParams;
  const calc = await store.getCalculator(id);
  if (!calc || calc.ownerId !== user.id) notFound();
  const versions = await store.listVersions(id);
  const version = (vid && versions.find((v) => v.id === vid)) || versions.find((v) => v.status === 'ready');
  if (!version?.config || !version.detection || !version.matchReport) notFound();
  const mr = version.matchReport;
  return (
    <>
      <Wizard
        key={version.id}
        calculatorId={calc.id}
        versionId={version.id}
        initial={version.config}
        maybeInputs={version.detection.maybeInputs}
        maybeOutputs={version.detection.maybeOutputs}
        lowConfidence={version.detection.lowConfidence && !version.config.inputs.length}
        match={{ total: mr.total, matched: mr.matched, answersTotal: mr.answersTotal, answersMatched: mr.answersMatched, noCached: mr.noCachedValue }}
      />
    </>
  );
}
