import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MICRO_VIEWPOINTS, useMicroStore } from './useMicroStore';

describe('useMicroStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useMicroStore.setState({
      activeEnvironment: 'bloodstream',
      isPlaying: true,
      playbackSpeed: 1,
      slowMotionActive: false,
      previousSpeed: 1,
      activeViewpoint: 'central',
      viewpointTick: 0,
      selectedObject: null,
      inspectionMode: false,
      labelsVisible: false,
      instructionsVisible: true,
      eduTooltipOpen: false,
      vignetteReplayTick: 0,
      baseVirusCount: 14,
      baseAntibodyCount: 22,
      interactionEventCount: 0,
      extraParticleCount: 0,
      removedAntibodyCount: 0,
      interactionNotice: null,
      interactionNoticeTick: 0,
      transitionFade: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts in bloodstream with continuous 1x playback and central view', () => {
    const state = useMicroStore.getState();
    expect(state.activeEnvironment).toBe('bloodstream');
    expect(state.isPlaying).toBe(true);
    expect(state.playbackSpeed).toBe(1);
    expect(state.activeViewpoint).toBe('central');
  });

  it('enters slow motion at 0.25x and restores the previous speed on exit', () => {
    const store = useMicroStore.getState();
    store.setPlaybackSpeed(1.5);
    store.setPlaying(false);

    store.enterSlowMotion();
    expect(useMicroStore.getState().playbackSpeed).toBe(0.25);
    expect(useMicroStore.getState().slowMotionActive).toBe(true);
    expect(useMicroStore.getState().isPlaying).toBe(true);
    expect(useMicroStore.getState().previousSpeed).toBe(1.5);

    useMicroStore.getState().exitSlowMotion();
    expect(useMicroStore.getState().playbackSpeed).toBe(1.5);
    expect(useMicroStore.getState().slowMotionActive).toBe(false);
  });

  it('wraps viewpoints cleanly forward and backward', () => {
    const store = useMicroStore.getState();
    store.stepViewpoint(-1);
    expect(useMicroStore.getState().activeViewpoint).toBe(
      MICRO_VIEWPOINTS[MICRO_VIEWPOINTS.length - 1].id,
    );

    useMicroStore.getState().stepViewpoint(1);
    expect(useMicroStore.getState().activeViewpoint).toBe(MICRO_VIEWPOINTS[0].id);
    expect(useMicroStore.getState().viewpointTick).toBe(2);
  });

  it('preserves playback speed and pause state when switching environments smoothly', () => {
    const store = useMicroStore.getState();
    store.setPlaybackSpeed(0.5);
    store.setPlaying(false);
    store.setSelectedObject({
      id: 'wbc-0',
      name: 'White Blood Cell',
      category: 'Immune',
      description: 'Test',
    });
    store.setInspectionMode(true);

    store.switchEnvironmentSmooth('cellular');
    expect(useMicroStore.getState().transitionFade).toBe(true);

    vi.advanceTimersByTime(220);
    expect(useMicroStore.getState().activeEnvironment).toBe('cellular');
    expect(useMicroStore.getState().selectedObject).toBeNull();
    expect(useMicroStore.getState().inspectionMode).toBe(false);
    expect(useMicroStore.getState().playbackSpeed).toBe(0.5);
    expect(useMicroStore.getState().isPlaying).toBe(false);

    vi.advanceTimersByTime(240);
    expect(useMicroStore.getState().transitionFade).toBe(false);
  });

  it('increments replay tick and resumes playback on replay', () => {
    const store = useMicroStore.getState();
    store.setPlaying(false);
    store.registerInteractionOutcome();
    expect(useMicroStore.getState().extraParticleCount).toBe(2);
    expect(useMicroStore.getState().removedAntibodyCount).toBe(1);
    expect(useMicroStore.getState().interactionNotice).toContain('16 : 21');

    store.triggerReplay();
    expect(useMicroStore.getState().vignetteReplayTick).toBe(1);
    expect(useMicroStore.getState().isPlaying).toBe(true);
    expect(useMicroStore.getState().extraParticleCount).toBe(0);
    expect(useMicroStore.getState().removedAntibodyCount).toBe(0);
    expect(useMicroStore.getState().interactionNotice).toBeNull();
  });

  it('caps extra particles and clears interaction notice cleanly', () => {
    const store = useMicroStore.getState();
    store.setBaseCounts(10, 4);
    for (let i = 0; i < 12; i++) {
      useMicroStore.getState().registerInteractionOutcome();
    }
    expect(useMicroStore.getState().extraParticleCount).toBe(18);
    expect(useMicroStore.getState().removedAntibodyCount).toBe(4);
    expect(useMicroStore.getState().interactionNotice).toContain('28 : 0');

    useMicroStore.getState().clearInteractionNotice();
    expect(useMicroStore.getState().interactionNotice).toBeNull();
  });
});
