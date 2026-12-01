// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one public entry of the /app-kit layer: import from '@holroyd/building-blocks/app-kit', never a deep path.
export { ErrorBoundary, type SafeError } from './ErrorBoundary';
export { andList, count, initialOf, longDay, LONG_MONTHS, relativeTime, shortDate, SHORT_MONTHS } from './format';
export { createNavContext } from './nav';
export { parseStored, type Schema } from './parseStored';
export { TimeoutError, withTimeout, type Timer } from './withTimeout';
export { buildErrorReport, describeOs, type ErrorReport } from './errorReport';
export { classifyError, loadFailedWords, loadFailure, type LoadFailure } from './errors';
export { createProblemLog, type ProblemEntry, type ProblemLogOptions } from './problemLog';
export { hasPhone, safeMessage, scrubPhone } from './scrub';
export { createLastSeen, type LastSeen } from './lastSeen';
export { createPrefs, pickBoolean, pickOneOf, type Prefs, type PrefsOptions } from './prefs';
export { chainClears, chooseRuntime } from './runtime';
export { DEFAULT_EMAIL_DOMAINS, suggestEmail } from './emailSuggest';
export { greeting, type GreetingWords } from './greeting';
export {
  dayLabel, isoDay, isoOf, monthGrid, monthTitle, parseIso, quickDays, shiftMonth, shortDayLabel, WEEKDAY_INITIALS,
} from './dayPicker';
export { autoplayOn, createDataPrefs, defaultDataPrefs, type DataPrefs } from './dataPrefs';
export { createLastPicks, type LastPicks } from './lastPicks';
export { createArrivalLog, timingReport, type Arrival, type ArrivalLog, type TimingReport } from './arrivalLog';
export { ApiError, isApiError, isRetryable } from './apiError';
export { FakeStore } from './fakeStore';
export { createRateLimiter, type RateLimiter, type RateLimiterOptions } from './rateLimit';
export { CODE_ALPHABET, normalizeCode, randomCode } from './randomCode';
export { createFakeRunner, type FakeRunner, type FakeRunnerOptions, type FakeRunnerStore } from './fakeRunner';
export {
  addMinutes, clampDate, dateFromParts, daysInMonth, formatDate, from12Hour, isDayDisabled, isoAddDays, isoAddMonths, moveDay, partsOf, spokenDate, spokenValue, to12Hour,
  type FormatOptions, type PickerMode,
} from './dateMath';
