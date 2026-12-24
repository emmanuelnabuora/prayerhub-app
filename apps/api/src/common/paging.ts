// Page numbers and sizes arrive as text in the web address, so keep them sane.
export function pageOf(page?: string): number {
  return Math.min(Math.max(Math.trunc(Number(page)) || 1, 1), 1000);
}
export function limitOf(limit?: string): number {
  return Math.min(Math.max(Math.trunc(Number(limit)) || 20, 1), 50);
}
