// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Button, Card, Txt, VideoPlayer, type VideoSurfaceProps } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/VideoPlayer', component: VideoPlayer };

// A stand-in surface: a real app passes a component that draws the video with its own engine.
const Surface = ({ playing, muted }: VideoSurfaceProps) => <Txt>{`Video here (${playing ? 'playing' : 'paused'}, ${muted ? 'muted' : 'sound on'})`}</Txt>;

const render = () => {
  const Demo = () => {
    const [open, setOpen] = useState(false);
    return (
      <Card>
        <Button label="Open the player" onPress={() => setOpen(true)} />
        {open ? <VideoPlayer uri="file://clip.mp4" surface={Surface} onRetry={noop} onClose={() => setOpen(false)} /> : null}
      </Card>
    );
  };
  return <Demo />;
};

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
