import { buildPoolConfig } from '../src/database/pool-config';

const ConnectionParameters = require('pg/lib/connection-parameters');

describe('buildPoolConfig', () => {
  const url = 'postgresql://u:p%40ss@db.example.com:6543/postgres';

  it('verifies the server certificate when a CA is supplied, even if the URL says no-verify', () => {
    const config = buildPoolConfig({ DATABASE_URL: `${url}?sslmode=no-verify&application_name=api`, DATABASE_CA_CERT: 'CERT' } as any);
    const effective = new ConnectionParameters(config);
    expect(effective.ssl).toMatchObject({ rejectUnauthorized: true, ca: 'CERT' });
    expect(effective.password).toBe('p@ss');
    expect(effective.application_name).toBe('api');
  });

  it('accepts a certificate with escaped line breaks', () => {
    expect((buildPoolConfig({ DATABASE_URL: url, DATABASE_CA_CERT: 'A\\nB' } as any).ssl as any).ca).toBe('A\nB');
  });

  it('keeps an encrypted connection when no CA is supplied', () => {
    expect(buildPoolConfig({ DATABASE_URL: url } as any)).toEqual({ connectionString: url, ssl: { rejectUnauthorized: false } });
  });
});
