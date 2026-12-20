import { apiUser, handle } from '@/lib/api';
import { ingestUpload, MAX_UPLOAD_BYTES, UserError } from '@/lib/service';

export const maxDuration = 60;

/** multipart/form-data with a "file" field. */
export const POST = handle(async (req) => {
  const user = await apiUser();
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) throw new UserError('That file is bigger than 5 MB. Please contact us and we will help.', 413);
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) throw new UserError('Please choose your Excel file.');
  const { calculator, version } = await ingestUpload(user, file.name, new Uint8Array(await file.arrayBuffer()));
  return Response.json({ calculatorId: calculator.id, versionId: version.id, status: version.status, error: version.error, findings: version.preflight?.findings });
});
