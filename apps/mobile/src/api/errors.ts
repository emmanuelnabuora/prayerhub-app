// The server's own explanation when it gave one, otherwise something helpful.
export function errorText(error: any, fallback = 'Something went wrong. Please check your connection and try again.'): string {
  const message = error?.response?.data?.message;
  if (error?.response?.status >= 500 || !message) return fallback;
  return Array.isArray(message) ? message[0] : String(message);
}
