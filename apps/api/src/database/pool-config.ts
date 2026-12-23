import { PoolConfig } from 'pg';

// Builds the Postgres connection settings.
//
// DATABASE_CA_CERT holds the Supabase CA certificate (Supabase dashboard >
// Project Settings > Database > SSL Configuration). When it is set, the server's
// certificate is fully verified. Without it the connection is still encrypted but
// the server's identity is not checked, so production should always set it.
//
// pg lets ssl options inside the connection string override the ssl object, so
// they are removed here. Otherwise "?sslmode=no-verify" in DATABASE_URL would
// silently switch verification back off.
export function buildPoolConfig(env: NodeJS.ProcessEnv = process.env): PoolConfig {
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();
  return {
    connectionString: stripSslParams(env.DATABASE_URL),
    ssl: ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: false },
  };
}

function stripSslParams(url?: string): string | undefined {
  if (!url) return url;
  const [base, query] = url.split(/\?(.*)/s);
  if (!query) return url;
  const kept = query.split('&').filter((p) => p && !/^(ssl|sslmode|sslcert|sslkey|sslrootcert|sslnegotiation|uselibpqcompat)(=|$)/i.test(p));
  return kept.length ? `${base}?${kept.join('&')}` : base;
}
