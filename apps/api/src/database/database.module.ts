import { Global, Logger, Module } from '@nestjs/common';
import { Pool } from 'pg';
import { buildPoolConfig } from './pool-config';

export const PG_POOL = 'PG_POOL';

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      useFactory: () => {
        if (!process.env.DATABASE_CA_CERT) {
          new Logger('Database').warn('DATABASE_CA_CERT is not set: the database certificate is not being verified');
        }
        return new Pool(buildPoolConfig());
      },
    },
  ],
  exports: [PG_POOL],
})
export class DatabaseModule {}
