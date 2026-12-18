import React from 'react';
import { BloodstreamScene } from './BloodstreamScene';
import { CellularEnvironmentScene } from './CellularEnvironmentScene';
import { useMicroStore } from '../../stores/useMicroStore';

interface MicroEnvironmentProps {
  quality: 'low' | 'medium' | 'high';
  globalPaused: boolean;
}

export const MicroEnvironment: React.FC<MicroEnvironmentProps> = ({ quality, globalPaused }) => {
  const {
    activeEnvironment,
    isPlaying,
    playbackSpeed,
    vignetteReplayTick,
    selectedObject,
    labelsVisible,
    setSelectedObject,
  } = useMicroStore();

  const effectivePlaying = isPlaying && !globalPaused;

  if (activeEnvironment === 'cellular') {
    return (
      <CellularEnvironmentScene
        quality={quality}
        isPlaying={effectivePlaying}
        playbackSpeed={playbackSpeed}
        replayTick={vignetteReplayTick}
        selectedId={selectedObject?.id ?? null}
        labelsVisible={labelsVisible}
        onSelectObject={setSelectedObject}
      />
    );
  }

  return (
    <BloodstreamScene
      quality={quality}
      isPlaying={effectivePlaying}
      playbackSpeed={playbackSpeed}
      replayTick={vignetteReplayTick}
      selectedId={selectedObject?.id ?? null}
      labelsVisible={labelsVisible}
      onSelectObject={setSelectedObject}
    />
  );
};
