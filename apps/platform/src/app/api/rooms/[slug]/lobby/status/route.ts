import { ensureAutoCaptions } from '@/server/captions/service';
import { config } from '@/server/config';
import { db } from '@/server/db';
import { notFound, tooManyRequests } from '@/server/errors';
import { assertSameOrigin, clientIp, handle, json, readJson } from '@/server/http';
import { limits } from '@/server/limits';
import { lk } from '@/server/livekit-client';
import { lobbyResponse } from '@/server/lobby/browser';
import { admissionActive, entryStatus, lobbyIdentity } from '@/server/lobby/service';
import { currentTenant, currentUser } from '@/server/request';
import { grantJoin } from '@/server/rooms/join';
import { findRoom } from '@/server/rooms/service';
import { lobbyStatusInput, roomSlug } from '@/server/validation';

export const dynamic = 'force-dynamic';

/** Polled by someone in the waiting room; returns the token once a moderator lets them in. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    assertSameOrigin(req);
    if (!limits.lobbyPollPerIp.take(`lobby:${clientIp(req)}`)) throw tooManyRequests();
    const ctx = await currentTenant();
    if (!ctx) throw notFound('Organização não encontrada');
    const room = await findRoom(db(), ctx.tenant.id, roomSlug.parse((await params).slug));
    if (!room) throw notFound('Sala não encontrada');

    const { id, secret } = await readJson(req, lobbyStatusInput);
    const entry = await entryStatus(db(), room, id, secret);
    const user = await currentUser();
    if (entry.userId !== (user?.id ?? null) || (!user && !room.allowGuests))
      return json({ status: 'denied' });
    if (entry.status !== 'approved') return json({ status: entry.status });

    if (!(await admissionActive(db(), lk(), room, id))) return json({ status: 'denied' });
    const grant = await grantJoin(db(), config(), room, {
      identity: lobbyIdentity(id, entry.userId),
      displayName: entry.displayName,
      role: entry.userId ? 'participant' : 'guest',
      // Admins and managers moderate and skip the waiting room: whoever waited is a member.
      orgRole: entry.userId ? 'member' : undefined,
    });
    if (room.autoTranscript) {
      void ensureAutoCaptions(db(), lk(), config().agentName, room, entry.userId, clientIp(req)).catch(
        () => undefined,
      );
    }
    return lobbyResponse(room, { id, secret }, { status: 'approved', ...grant });
  });
}
