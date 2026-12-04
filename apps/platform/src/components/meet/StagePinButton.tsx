'use client';

import { type TrackReferenceOrPlaceholder, useEnsureTrackRef } from '@livekit/components-react';
import { Track } from 'livekit-client';
import { useId, useRef } from 'react';
import { useT } from '@/i18n/client';
import { displayName } from '@/lib/a11y';
import { Icon } from '../ui/Icon';

export function stageItemSid(track: TrackReferenceOrPlaceholder): string {
  return track.source === Track.Source.ScreenShare
    ? (track.publication?.trackSid ?? '')
    : track.participant.sid;
}

export function StagePinButton(props: {
  focused?: string;
  shared?: string;
  saving: boolean;
  onPersonal: (sid: string) => void;
  onShared?: (sid: string, enabled: boolean) => Promise<void>;
}) {
  const track = useEnsureTrackRef();
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const labelId = useId();
  const sid = stageItemSid(track);
  const name = displayName(track.participant, t('room.aiAssistant'));
  const what = track.source === Track.Source.ScreenShare ? t('room.tile.presentationOf', { name }) : name;
  const label = t('room.tile.pinItem', { name: what });
  return (
    <>
      <button
        type="button"
        className="stage-pin-button"
        data-active={sid === props.focused || sid === props.shared}
        disabled={!sid}
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onClick={(event) => {
          const menu = dialog.current;
          if (!menu) return;
          const anchor = event.currentTarget.getBoundingClientRect();
          menu.showModal();
          menu.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - menu.offsetWidth - 8))}px`;
          menu.style.top = `${Math.max(8, Math.min(anchor.bottom + 4, innerHeight - menu.offsetHeight - 8))}px`;
        }}
      >
        <Icon name="more_vert" size={24} />
      </button>
      <dialog
        ref={dialog}
        className="stage-pin-menu"
        aria-labelledby={labelId}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            dialog.current?.close();
        }}
      >
        <strong id={labelId}>{label}</strong>
        <button
          type="button"
          onClick={() => {
            dialog.current?.close();
            props.onPersonal(sid);
          }}
        >
          {t(sid === props.focused ? 'room.tile.unpinMine' : 'room.tile.pinMine')}
        </button>
        {props.onShared && (
          <button
            type="button"
            disabled={props.saving}
            onClick={() => {
              dialog.current?.close();
              void props.onShared?.(sid, sid !== props.shared);
            }}
          >
            {t(sid === props.shared ? 'room.tile.unpinEveryone' : 'room.tile.pinEveryone')}
          </button>
        )}
      </dialog>
    </>
  );
}
