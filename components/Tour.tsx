'use client';
import { useCallback, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';

type TourDef = { key: string; steps: DriveStep[] };
const t = (sel: string) => `[data-tour="${sel}"]`;

function tourFor(path: string): TourDef | null {
  if (path === '/app') {
    return {
      key: 'dashboard',
      steps: [
        { popover: { title: 'Welcome to xlai', description: 'Turn an Excel tool into a live web page in four steps. This 30-second tour shows you around.' } },
        { element: t('upload'), popover: { title: '1. Upload your Excel', description: 'Drop your .xlsx file here. We read it, find the boxes people fill in, and find the results.', side: 'left' } },
        { element: t('calcs'), popover: { title: '2. Your tools', description: 'Every tool you create is listed here with its status and how many calculations people have run.', side: 'right' } },
        { element: t('kpis'), popover: { title: 'Plan and usage', description: 'See your plan, how many tools are live, and your monthly calculations at a glance.', side: 'bottom' } },
        { element: t('nav'), popover: { title: 'Move around', description: 'Tools lists your work. Billing manages your plan and invoices.', side: 'bottom' } },
        { element: t('demo'), popover: { title: 'Want to see it first?', description: 'Watch a short animated demo of the whole flow, from upload to a shareable link.', side: 'bottom' } },
        { element: t('help'), popover: { title: 'Need a hand?', description: 'Send us your file and we will set it up for you, or message us any time.', side: 'left' } },
      ],
    };
  }
  if (/^\/app\/c\/[^/]+\/review$/.test(path)) {
    return {
      key: 'setup',
      steps: [
        { element: t('setup-name'), popover: { title: 'Name it', description: 'This is the title and short description visitors see.', side: 'bottom' } },
        { element: t('setup-match'), popover: { title: 'Proof it matches Excel', description: 'We recalculate your file and compare every result with Excel. Green means they agree.', side: 'bottom' } },
        { element: t('setup-inputs'), popover: { title: 'Inputs', description: 'These are the boxes people fill in. Rename them, change the type, add a unit, or untick any you do not want shown.', side: 'right' } },
        { element: t('setup-outputs'), popover: { title: 'Results', description: 'Pick which results to show and choose the Main one. It is shown biggest.', side: 'left' } },
        { element: t('setup-fixed'), popover: { title: 'Fixed values', description: 'Rates, fees and other values stored in your file. Type a new one to use it here, and see its effect on every result. Your Excel file is not changed.', side: 'right' } },
        { element: t('setup-sheet'), popover: { title: 'Something missing?', description: 'Open your sheet, click any cell to see its formula and what feeds it, or make it an input or a result.', side: 'bottom' } },
        { element: t('setup-save'), popover: { title: 'Save and preview', description: 'Save your choices and try the tool. You can change everything later.', side: 'bottom' } },
      ],
    };
  }
  if (/^\/app\/c\/[^/]+\/records$/.test(path)) {
    return {
      key: 'records',
      steps: [
        { element: t('rec-filters'), popover: { title: 'Find any result', description: 'Search by name, phone or reference number, or filter by date.', side: 'bottom' } },
        { element: t('rec-table'), popover: { title: 'Every saved calculation', description: 'Open a record to see the inputs and results exactly as the visitor saw them, and print it.', side: 'top' } },
      ],
    };
  }
  if (/^\/app\/c\/[^/]+$/.test(path)) {
    return {
      key: 'manage',
      steps: [
        { element: t('m-open'), popover: { title: 'Try it', description: 'Open the tool exactly as your visitors will see it.', side: 'bottom' } },
        { element: t('m-inspect'), popover: { title: 'Inspect formulas', description: 'Read-only view of your sheet. Click a result to see its formula and trace it back to the inputs.', side: 'bottom' } },
        { element: t('m-golive'), popover: { title: 'Go live and share', description: 'Make it live, then copy the link, send it on WhatsApp, download a QR code, or embed it on your website.', side: 'right' } },
        { element: t('m-match'), popover: { title: 'Match Check', description: 'Proof that the web tool gives the same results as your Excel file.', side: 'right' } },
        { element: t('m-settings'), popover: { title: 'Settings', description: 'Name, web address, whether visitors can save results, and your branding.', side: 'left' } },
        { element: t('m-records'), popover: { title: 'Records and updates', description: 'See saved results, export a CSV, or upload a new Excel file. Your link stays the same.', side: 'left' } },
      ],
    };
  }
  if (path === '/app/billing') {
    return {
      key: 'billing',
      steps: [
        { element: t('b-plans'), popover: { title: 'Choose a plan', description: 'Pick monthly or yearly. You pay only to go live. Previewing your tool is free.', side: 'right' } },
        { element: t('b-current'), popover: { title: 'Your plan', description: 'Renewal date, invoices, payment method and cancellation live here.', side: 'left' } },
      ],
    };
  }
  return null;
}

const seenKey = (k: string) => `xlai-tour-${k}`;

export function TourButton() {
  const pathname = usePathname();
  // Only offer a tour where there is one (not on the landing page).
  if (!tourFor(pathname)) return null;
  return (
    <button type="button" className="btn btn-icon" onClick={() => window.dispatchEvent(new Event('xlai:tour'))} title="Take a guided tour of this page">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5 L13.4 13.4 L8.5 15.5 L10.6 10.6 Z" /></svg>
      Tour
    </button>
  );
}

export default function Tour() {
  const pathname = usePathname();

  const start = useCallback((force: boolean) => {
    const def = tourFor(pathname);
    if (!def) return;
    try { if (!force && localStorage.getItem(seenKey(def.key))) return; } catch { /* storage blocked: still offer the tour */ }
    const steps = def.steps.filter((s) => !s.element || document.querySelector(s.element as string));
    if (!steps.length) return;
    const d = driver({
      steps,
      showProgress: true,
      allowClose: true,
      overlayOpacity: 0.55,
      stagePadding: 6,
      stageRadius: 10,
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Done',
      progressText: '{{current}} of {{total}}',
      popoverClass: 'xlai-tour',
      onDestroyed: () => { try { localStorage.setItem(seenKey(def.key), '1'); } catch { /* ignore */ } },
    });
    d.drive();
  }, [pathname]);

  useEffect(() => {
    const timer = window.setTimeout(() => start(false), 700);
    return () => window.clearTimeout(timer);
  }, [start]);

  useEffect(() => {
    const on = () => start(true);
    window.addEventListener('xlai:tour', on);
    return () => window.removeEventListener('xlai:tour', on);
  }, [start]);

  return null;
}
