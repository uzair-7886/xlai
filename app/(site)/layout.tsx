import SiteHeader from '@/components/SiteHeader';
import HelpPanel from '@/components/HelpPanel';
import { currentUser } from '@/lib/auth';
import Tour from '@/components/Tour';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <>
      <SiteHeader />
      <main id="main">{children}</main>
      {user && <Tour />}
      {user && <HelpPanel email={process.env.NEXT_PUBLIC_SUPPORT_EMAIL} calUrl={process.env.NEXT_PUBLIC_CAL_URL} whatsappUrl={process.env.NEXT_PUBLIC_WHATSAPP_URL} />}
    </>
  );
}
