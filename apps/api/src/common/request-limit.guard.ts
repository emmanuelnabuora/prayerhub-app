import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { createHash } from 'crypto';
import { clientIp } from './client-ip';

// Applies the @Throttle limits. Signed-in people are counted one by one, because a
// whole church can share a single internet address.
@Injectable()
export class RequestLimitGuard extends ThrottlerGuard {
  protected errorMessage = 'You are doing that a little too fast. Please wait a minute and try again.';

  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    return context.getType() !== 'http';
  }

  protected async getTracker(req: any): Promise<string> {
    const token = req.headers?.authorization;
    return token ? createHash('sha256').update(token).digest('hex') : clientIp(req);
  }
}
