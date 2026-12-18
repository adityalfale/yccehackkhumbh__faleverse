import { describe, expect, it } from 'vitest';
import {
  ORGAN_CHAPTERS,
  ORGAN_DURATION_SECONDS,
  deriveTimelineVisuals,
  getChapterForTime,
  useOrganStore,
} from './useOrganStore';

describe('Deterministic 30-second organ timeline controller', () => {
  it('maps chapters deterministically across 0–30s playback time', () => {
    expect(ORGAN_DURATION_SECONDS).toBe(30);
    expect(ORGAN_CHAPTERS).toHaveLength(4);
    expect(getChapterForTime(0).id).toBe('anatomy');
    expect(getChapterForTime(6).id).toBe('tissue');
    expect(getChapterForTime(13).id).toBe('inflammation');
    expect(getChapterForTime(22).id).toBe('clinical');
    expect(getChapterForTime(30).id).toBe('clinical');
  });

  it('produces reversible morph/inflammation factors when scrubbing forward & back', () => {
    const start = deriveTimelineVisuals(2);
    expect(start.sceneKind).toBe('organ');
    expect(start.inflammationFactor).toBe(0);

    const midTissue = deriveTimelineVisuals(9.5);
    expect(midTissue.sceneKind).toBe('tissue');
    expect(midTissue.inflammationFactor).toBe(0);

    const peakInflame = deriveTimelineVisuals(18);
    expect(peakInflame.sceneKind).toBe('tissue');
    expect(peakInflame.inflammationFactor).toBe(1);

    // Scrubbing back restores exact prior state deterministically
    const rewound = deriveTimelineVisuals(2);
    expect(rewound).toEqual(start);
  });

  it('stops cleanly at 30s without auto-restarting and preserves pause state', () => {
    const store = useOrganStore.getState();
    store.restart();
    store.setPlaybackSpeed(2);
    store.advanceTime(10); // +20s at 2x
    expect(useOrganStore.getState().currentTime).toBe(20);
    expect(useOrganStore.getState().isPlaying).toBe(true);

    store.pause();
    const pausedAt = useOrganStore.getState().currentTime;
    store.advanceTime(5);
    expect(useOrganStore.getState().currentTime).toBe(pausedAt);

    store.play();
    store.advanceTime(10); // clamps at 30s
    expect(useOrganStore.getState().currentTime).toBe(30);
    expect(useOrganStore.getState().isPlaying).toBe(false);
    expect(useOrganStore.getState().hasEnded).toBe(true);
  });
});
