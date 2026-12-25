import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import axios from 'axios';

// Sends email through Resend. Until its key is set up, "ready" is false.
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly key = process.env.RESEND_API_KEY;
  private readonly url = process.env.RESEND_URL ?? 'https://api.resend.com/emails';

  get ready() {
    return !!this.key;
  }

  async send(to: string, subject: string, lines: string[]) {
    try {
      await axios.post(this.url, {
        from: 'PrayerHub <hello@prayerhub.io>',
        to: [to],
        reply_to: 'gigapptechnologies@gmail.com',
        subject,
        text: `${lines.join('\n\n')}\n\nPrayerHub\nhttps://prayerhub.io`,
      }, { headers: { Authorization: `Bearer ${this.key}` }, timeout: 10_000 });
    } catch (error: any) {
      // Never the address or the message.
      this.logger.error(`Email was not sent: ${error.response?.status ?? error.code}`);
      throw new ServiceUnavailableException("We couldn't send the email just now. Please try again in a few minutes.");
    }
  }
}
