import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createTransport } from 'nodemailer';

import type { MailConfig } from '../config.js';

import { createRateLimiter } from '../rate-limit.js';

/** One email, in plain text. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send: (message: MailMessage) => Promise<void>;
}

const SENDER = 'Mathemon';

const smtpMailer = (smtpUrl: string, from: string): Mailer => {
  // Seconds, not nodemailer's minutes: a mail server that hangs fails one email, never ties up the API.
  const transport = createTransport({
    url: smtpUrl,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return {
    send: async (message) => {
      await transport.sendMail({ from: { name: SENDER, address: from }, ...message });
    },
  };
};

/** Development and the end-to-end tests: each email is a file in `folder`, or a line in the log. */
const localMailer = (folder: string | undefined): Mailer => ({
  send: async (message) => {
    if (folder === undefined) {
      console.log(`Email to ${message.to}: ${message.subject}\n\n${message.text}\n`);
      return;
    }
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, `${Date.now()}-${randomUUID()}.json`), JSON.stringify(message));
  },
});

/** An address gets only so many emails an hour, whoever asks for them, so nobody can flood someone's inbox. */
export const limitPerRecipient = (mailer: Mailer, limit = 6): Mailer => {
  const allow = createRateLimiter({ limit, windowMs: 60 * 60 * 1000 });
  return {
    send: async (message) => {
      if (allow(message.to.toLowerCase())) {
        await mailer.send(message);
      }
    },
  };
};

export const createMailer = (config: MailConfig): Mailer =>
  limitPerRecipient(
    config.kind === 'smtp' ? smtpMailer(config.smtpUrl, config.from) : localMailer(config.folder),
  );
