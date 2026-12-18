import { EventEmitter } from 'node:events';
import type { EmailSummary } from './db.js';

class EmailEventBus extends EventEmitter {
  emitNewEmail(address: string, email: EmailSummary): void {
    this.emit(`inbox:${address.toLowerCase()}`, email);
  }

  onNewEmail(address: string, listener: (email: EmailSummary) => void): () => void {
    const channel = `inbox:${address.toLowerCase()}`;
    this.on(channel, listener);
    return () => {
      this.off(channel, listener);
    };
  }
}

export const emailEvents = new EmailEventBus();
