import { cookies } from 'next/headers';
import { config } from '../config';
import { db } from '../db';
import { AppError } from '../errors';
import { json } from '../http';
import type { Room } from '../rooms/service';
import { lobbyStatusInput } from '../validation';
import { entryStatus } from './service';

type Ticket = { id: string; secret: string };

export function lobbyResponse(room: Room, ticket: Ticket, body: unknown, status = 200) {
  const cookie = [
    `impa_lobby=${ticket.id}.${ticket.secret}`,
    `Path=/api/rooms/${encodeURIComponent(room.slug)}/`,
    'HttpOnly',
    'SameSite=Strict',
    ...(config().secureCookies ? ['Secure'] : []),
  ].join('; ');
  return json(body, status, { 'set-cookie': cookie });
}

export async function rememberedEntry(room: Room, userId: string | null) {
  const value = (await cookies()).get('impa_lobby')?.value;
  if (!value) return null;
  const [id, secret] = value.split('.');
  const parsed = lobbyStatusInput.safeParse({ id, secret });
  if (!parsed.success) return null;
  try {
    const entry = await entryStatus(db(), room, id, secret);
    return entry.userId === userId ? { entry, ticket: parsed.data } : null;
  } catch (err) {
    if (err instanceof AppError && err.status === 404) return null;
    throw err;
  }
}
