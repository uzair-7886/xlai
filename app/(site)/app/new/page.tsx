import { redirect } from 'next/navigation';

// Upload now lives on the dashboard: one screen fewer.
export default function NewCalculator() {
  redirect('/app');
}
