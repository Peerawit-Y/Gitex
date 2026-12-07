import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { TechBackground } from './components/TechBackground';
import { Scene1Hook } from './scenes/Scene1Hook';
import { Scene2Reveal } from './scenes/Scene2Reveal';
import { Scene3Swimlane } from './scenes/Scene3Swimlane';
import { Scene4RadarPR } from './scenes/Scene4RadarPR';
import { Scene5EditorPet } from './scenes/Scene5EditorPet';
import { Scene6Outro } from './scenes/Scene6Outro';

export const GitexPromo: React.FC = () => {
  return (
    <AbsoluteFill>
      <TechBackground />

      {/* 0s - 4.5s (135 frames) */}
      <Sequence from={0} durationInFrames={135}>
        <Scene1Hook />
      </Sequence>

      {/* 4.5s - 9.0s (135 frames) */}
      <Sequence from={135} durationInFrames={135}>
        <Scene2Reveal />
      </Sequence>

      {/* 9.0s - 15.5s (195 frames) */}
      <Sequence from={270} durationInFrames={195}>
        <Scene3Swimlane />
      </Sequence>

      {/* 15.5s - 21.5s (180 frames) */}
      <Sequence from={465} durationInFrames={180}>
        <Scene4RadarPR />
      </Sequence>

      {/* 21.5s - 26.0s (135 frames) */}
      <Sequence from={645} durationInFrames={135}>
        <Scene5EditorPet />
      </Sequence>

      {/* 26.0s - 30.0s (120 frames) */}
      <Sequence from={780} durationInFrames={120}>
        <Scene6Outro />
      </Sequence>
    </AbsoluteFill>
  );
};
