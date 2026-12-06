// Komposisi NEO: cerita kartun 3D berbasis data dari aplikasi NEO AI STUDIO (lihat src/neo/).
import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {NeoStory} from './neo/NeoStory';
import {SAMPLE} from './neo/sample';
import type {NeoStoryProps} from './neo/types';

const Root = () => (
  <Composition
    id="NEO"
    component={NeoStory as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={SAMPLE.frames}
    defaultProps={SAMPLE as unknown as Record<string, unknown>}
    calculateMetadata={({props}) => ({durationInFrames: Math.max(30, (props as unknown as NeoStoryProps).frames)})}
  />
);
registerRoot(Root);
