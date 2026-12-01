// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Button, ImageViewer } from '..';
import { DARK, LIGHT } from './helpers';
import { SAMPLE_IMAGES } from './sampleImages';

export default { title: 'Native/ImageViewer', component: ImageViewer };

function Demo() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <>
      <Button label="Open the pictures" onPress={() => setOpen(true)} />
      <ImageViewer visible={open} items={SAMPLE_IMAGES} index={index} onIndexChange={setIndex} onClose={() => setOpen(false)} />
    </>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
