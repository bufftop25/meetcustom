'use client';

import {
  CarouselLayout,
  FocusLayoutContainer,
  GridLayout,
  ParticipantTile,
  type TrackReferenceOrPlaceholder,
  useTracks,
} from '@livekit/components-react';
import { RoomEvent, Track } from 'livekit-client';
import { useEffect, useState } from 'react';
import { CAPTIONER_ATTRIBUTE } from '@/lib/captions';
import { useT } from '@/i18n/client';
import { api } from '../api';
import { MeetTile } from './MeetTile';
import { StagePinButton, stageItemSid } from './StagePinButton';
import { useRoomState } from './useRoomState';

export function MeetStage(props: {
  slug: string;
  breakout: number;
  canManage: boolean;
  notify: (message: string) => void;
}) {
  const t = useT();
  const { stagePin } = useRoomState();
  const [personal, setPersonal] = useState<{ sid: string; enabled: boolean; revision?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 640px)');
    const resize = () => setNarrow(query.matches);
    resize();
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, []);
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { updateOnlyOn: [RoomEvent.ActiveSpeakersChanged], onlySubscribed: false },
  ).filter((track) => track.participant.attributes?.[CAPTIONER_ATTRIBUTE] !== 'captions');

  const bySid = (sid: string) => tracks.find((track) => stageItemSid(track) === sid);
  const shared = stagePin?.enabled ? bySid(stagePin.sid) : undefined;
  const auto = tracks.find(
    (track) =>
      track.source === Track.Source.ScreenShare &&
      (track.participant.isLocal || track.publication?.isSubscribed) &&
      (stagePin?.enabled !== false || stagePin.sid !== stageItemSid(track)),
  );
  const preferred = shared ?? auto;
  const mine = personal?.revision === stagePin?.revision ? personal : null;
  let focus = preferred;
  if (mine?.enabled) focus = bySid(mine.sid) ?? preferred;
  else if (mine && preferred && stageItemSid(preferred) === mine.sid) focus = undefined;

  async function pinForRoom(sid: string, enabled: boolean) {
    setSaving(true);
    try {
      await api(`/api/rooms/${encodeURIComponent(props.slug)}/pin`, {
        body: { sid, enabled, breakout: props.breakout },
      });
    } catch (err) {
      props.notify(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  }

  const focusedSid = focus && stageItemSid(focus);
  const tile = (trackRef?: TrackReferenceOrPlaceholder) => (
    <ParticipantTile trackRef={trackRef} className="meet-tile">
      <MeetTile />
      <StagePinButton
        focused={focusedSid}
        shared={stagePin?.enabled ? stagePin.sid : undefined}
        saving={saving}
        onPersonal={(sid) => setPersonal({ sid, enabled: sid !== focusedSid, revision: stagePin?.revision })}
        onShared={props.canManage ? pinForRoom : undefined}
      />
    </ParticipantTile>
  );
  const others = tracks.filter((track) => stageItemSid(track) !== focusedSid);
  return (
    <div className="meet-stage">
      {!focus ? (
        <GridLayout tracks={tracks} className="meet-grid">
          {tile()}
        </GridLayout>
      ) : (
        <FocusLayoutContainer className="meet-focus">
          <div className="meet-focus-main">{tile(focus)}</div>
          {others.length > 0 && (
            <CarouselLayout
              tracks={others}
              orientation={narrow ? 'horizontal' : 'vertical'}
              className="lk-carousel meet-strip"
            >
              {tile()}
            </CarouselLayout>
          )}
        </FocusLayoutContainer>
      )}
    </div>
  );
}
