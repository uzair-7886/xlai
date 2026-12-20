import { apiUser, handle, readJson } from '@/lib/api';
import { store } from '@/lib/store';

export const PATCH = handle(async (req) => {
  const u = await apiUser();
  const b = await readJson<{ fullName?: string; phone?: string; country?: string; timezone?: string }>(req);
  let timezone = u.timezone;
  if (b.timezone) {
    try {
      new Intl.DateTimeFormat('en', { timeZone: b.timezone });
      timezone = b.timezone;
    } catch {
      /* keep the old one */
    }
  }
  const p = await store.upsertProfile(u.email, {
    fullName: b.fullName?.trim().slice(0, 120) || u.fullName,
    phone: b.phone?.trim().slice(0, 40) || u.phone,
    country: b.country?.trim().slice(0, 60) || u.country,
    timezone,
  });
  return Response.json({ ok: true, profile: p });
});
