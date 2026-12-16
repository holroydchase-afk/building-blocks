// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R17: how a FAB drawn inside a Screen tells that Screen its laid-out height, so `fabSpace` keeps the measured room clear
// instead of an estimate. Internal (not exported from the package): Screen provides it, FAB reads it.
import { createContext, useContext } from 'react';

/** Takes the FAB layer's height in points (0 when the FAB is gone). null outside a Screen with `fabSpace`. */
export const FabRoomContext = createContext<((height: number) => void) | null>(null);
export const useFabRoomReport = () => useContext(FabRoomContext);
