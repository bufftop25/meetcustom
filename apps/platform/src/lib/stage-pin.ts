/** The SID identifies one live participant (including camera off) or one screen publication. */
export interface StagePin {
  sid: string;
  enabled: boolean;
  revision: string;
}

export function readStagePin(value: unknown): StagePin | undefined {
  if (!value || typeof value !== 'object' || !('stagePin' in value)) return;
  const pin = value.stagePin as Partial<StagePin> | null;
  if (
    pin &&
    typeof pin.sid === 'string' &&
    typeof pin.enabled === 'boolean' &&
    typeof pin.revision === 'string'
  ) {
    return { sid: pin.sid, enabled: pin.enabled, revision: pin.revision };
  }
}
