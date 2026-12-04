import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { MAX_BREAKOUTS } from '@/server/breakouts/service';
import { db } from '@/server/db';
import { conflict, forbidden, notFound, tooManyRequests } from '@/server/errors';
import { assertSameOrigin, handle, json, readJson } from '@/server/http';
import { limits } from '@/server/limits';
import { livekitRoomName } from '@/server/livekit';
import { lk } from '@/server/livekit-client';
import { currentTenant, currentUser } from '@/server/request';
import { changeLiveState } from '@/server/room-state';
import { findRoom, managesRoom } from '@/server/rooms/service';
import { roomSlug } from '@/server/validation';

const pinInput = z.object({
  sid: z.string().min(1).max(128),
  enabled: z.boolean(),
  breakout: z.number().int().min(0).max(MAX_BREAKOUTS),
});

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    assertSameOrigin(req);
    const user = await currentUser();
    const ctx = await currentTenant();
    if (!user || !ctx) throw forbidden();
    const room = await findRoom(db(), ctx.tenant.id, roomSlug.parse((await params).slug));
    if (!room) throw notFound();
    if (!managesRoom(room, user)) throw forbidden();
    if (!limits.writePerUser.take(`pin:${user.id}`)) throw tooManyRequests();
    const { sid, enabled, breakout } = await readJson(req, pinInput);
    const name = livekitRoomName(room.tenantId, room.slug, breakout);
    const client = lk();
    if (enabled) {
      const people = await client.listParticipants(name);
      if (!people.some((p) => p.sid === sid || p.screenTrackSids?.includes(sid))) throw notFound();
    }
    const stagePin = { sid, enabled, revision: randomUUID() };
    const running = await changeLiveState(db(), client, name, (state) => {
      if (!enabled && state.stagePin?.enabled && state.stagePin.sid !== sid) {
        throw conflict('Outro item já está fixado.');
      }
      return { ...state, stagePin };
    });
    if (!running) throw notFound();
    return json({ ok: true });
  });
}
