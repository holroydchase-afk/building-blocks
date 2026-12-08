// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Web twin of saveToPhone.ts: the browser downloads the file instead. `library` is not needed here.
import type { MediaLibraryLike, SaveResult } from './saveToPhone';

export type { MediaLibraryLike, SaveResult };
export function createSaveToPhone({ extension = 'jpg', mime = 'image/jpeg' }: { library?: MediaLibraryLike; extension?: string; mime?: string } = {}):
  (bytes: Uint8Array, name: string) => Promise<SaveResult> {
  if (!/^[A-Za-z0-9]{1,8}$/.test(extension)) throw new Error('bad extension');
  return async (bytes, name) => {
    if (!/^[A-Za-z0-9._-]{1,128}$/.test(name) || name.startsWith('.')) throw new Error('bad name');
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.${extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    const timer = setTimeout(() => URL.revokeObjectURL(url), 10_000) as unknown as { unref?: () => void };
    timer.unref?.(); // a Node or test process is not kept alive for this clean-up; browsers return a number and skip it
    return 'saved';
  };
}
