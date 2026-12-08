// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The media layer's one public entry (`@holroyd/building-blocks/media`): clean, compress and prepare images and short
// videos on the device before anything leaves it. Pure TypeScript: no Expo import anywhere under it. The fixture
// builders are a separate entry (`./media/testing`).
export { MediaError, type MediaErrorCode } from './errors';
export { MEDIA_POLICY, type FieldGroup, type FieldRule, type MediaPolicy } from './policy';
export { cleanImage, verifyClean } from './clean';
export { cleanVideo, verifyVideoClean, videoMimeType } from './cleanVideo';
export {
  DISPLAY_LONG_EDGE, DISPLAY_QUALITY, MAX_VIDEO_BYTES, THUMB_LONG_EDGE, THUMB_MAX_BYTES, THUMB_TARGET_BYTES, VIDEO_MAX_MS,
  buildMediaSpec, checkVideo, fitLongEdge, hasExif, processImage, processPoster, processVideo,
  type Encoded, type LoadedImage, type Manipulator, type MediaSpec, type PipelineDeps, type ProcessedImage, type ProcessedVideo, type SpecOptions, type VerifiedStripped,
} from './pipeline';
export { prepareItem, type MediaQueueItem, type PrepareDeps } from './prepare';
export { PREVIEW_LONG_EDGE, makePreviewBytes } from './preview';
export { FUTURE_SLACK_MS, captureInfo, phoneTimeZone, takenAtFromAsset, type AssetDateSource, type CaptureInfo, type PhoneZone } from './captureDate';
export { NEAR_DUPLICATE_BITS, dHash64, grayFromJpeg, hamming, isDark, meanLuma, nearDuplicateGroups, sharpness, type Gray } from './pixels';
