import React from 'react';
import { Composition } from 'remotion';
import { GitexPromo } from './GitexPromo';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="GitexPromo"
      component={GitexPromo}
      durationInFrames={900}
      fps={30}
      width={1080}
      height={1920}
    />
  );
};
