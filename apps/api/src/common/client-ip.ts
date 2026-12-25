// Google Cloud Run adds the caller's real address at the end of this header.
// Anything before it was sent by the caller and can be made up.
export function clientIp(req: any): string {
  const header = req.headers?.['x-forwarded-for'];
  const last = String(Array.isArray(header) ? header[header.length - 1] : header ?? '').split(',').pop()!.trim();
  return last || req.ip || 'unknown';
}
