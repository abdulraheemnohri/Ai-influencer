import { randomBytes } from 'node:crypto';

const ticketGlobal = globalThis as typeof globalThis & {
  __pulsecraftLiveTickets?: Map<string, number>;
};

const TICKET_TTL_MS = 60_000;
const MAX_ACTIVE_TICKETS = 2_000;

function getTickets(): Map<string, number> {
  if (!ticketGlobal.__pulsecraftLiveTickets) {
    ticketGlobal.__pulsecraftLiveTickets = new Map<string, number>();
  }
  return ticketGlobal.__pulsecraftLiveTickets;
}

/** Issue a cryptographically random single-use ticket with a one-minute TTL. */
export function issueLiveTicket(now = Date.now()): {
  ticket: string;
  expiresAt: number;
} {
  const tickets = getTickets();
  for (const [value, expiresAt] of tickets) {
    if (expiresAt <= now) tickets.delete(value);
  }

  if (tickets.size >= MAX_ACTIVE_TICKETS) {
    throw new Error('Live session ticket capacity reached. Try again shortly.');
  }

  const ticket = randomBytes(32).toString('hex');
  const expiresAt = now + TICKET_TTL_MS;
  tickets.set(ticket, expiresAt);
  return { ticket, expiresAt };
}

/**
 * Consume a ticket exactly once. Expired or unknown values are rejected.
 * Consumption is synchronous so parallel WebSocket upgrades cannot reuse it.
 */
export function consumeLiveTicket(
  ticket: string | undefined,
  now = Date.now(),
): boolean {
  if (!ticket || !/^[a-f0-9]{64}$/i.test(ticket)) return false;
  const tickets = getTickets();
  const expiresAt = tickets.get(ticket);
  if (expiresAt === undefined) return false;

  tickets.delete(ticket);
  return expiresAt > now;
}
