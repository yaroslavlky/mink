import type { RunEvent } from './process.js';

export interface EventQuery {
  action: 'events' | 'logs';
  owner?: string;
  limit?: number;
  after?: number;
}

/** Cursors belong to a supervisor session, independent of filters or buffer length. */
export class EventLog {
  private sequence = 0;
  private readonly events: (RunEvent & { sequence: number })[] = [];
  constructor(private readonly capacity = 5000) {}
  push(event: RunEvent) {
    this.events.push({ ...event, sequence: ++this.sequence });
    if (this.events.length > this.capacity) this.events.shift();
  }
  read({ owner, action, after, limit = 200 }: EventQuery) {
    const size = Math.min(this.capacity, Math.max(1, limit));
    const matches = this.events.filter(
      (event) =>
        (!owner || event.id === owner) &&
        (action === 'events' || event.type === 'stdout' || event.type === 'stderr') &&
        (after === undefined || event.sequence > after),
    );
    return after === undefined ? matches.slice(-size) : matches.slice(0, size);
  }
}
