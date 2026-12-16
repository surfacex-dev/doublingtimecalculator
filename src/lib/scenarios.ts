/**
 * scenarios.ts — saved scenarios and shareable links.
 *
 * Two related features share one data model:
 *
 *   1. "Copy link" — the current calculator state written into a URL, so a
 *      result can be pasted into a chat, an email or a bug report. The
 *      receiving page reads the same params back.
 *   2. "Save scenario" — a named entry kept in localStorage so a reader can
 *      compare several rates side by side ("what does 4% look like against
 *      8%?"). Nothing is sent anywhere; it is the visitor's own device.
 *
 * The storage key is a single global constant on purpose: a scenario saved
 * on the doubling-time-calculator page must still be there when the reader
 * opens the Rule of 72 calculator, otherwise "compare" only works within one
 * page and the feature is not worth the button.
 *
 * LocalStorage can throw (Safari private mode, disabled cookies, quota).
 * Every function here takes the storage object as an argument and degrades
 * to "no saved scenarios" rather than crashing the page.
 */

export type ScenarioModel = 'discrete' | 'continuous';

export interface SavedScenario {
  /** Stable id — the epoch millis of the save, suffixed if it collides. */
  id: string;
  /** Human label, e.g. "8% monthly". */
  label: string;
  rate: number;
  model: ScenarioModel;
  /** Compounding steps per year (discrete only). */
  compounds: number;
  /** Inflation % used for the real-return comparison (0 = off). */
  inflation: number;
  /** Epoch millis. */
  savedAt: number;
}

export const SCENARIO_STORAGE_KEY = 'dtc-saved-scenarios';

/** More than this and the compare table stops being readable on a phone. */
export const MAX_SAVED_SCENARIOS = 8;

/** Minimal shape of the localStorage API we depend on. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function isScenario(value: unknown): value is SavedScenario {
  if (!value || typeof value !== 'object') return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.id === 'string' &&
    typeof s.label === 'string' &&
    typeof s.rate === 'number' &&
    Number.isFinite(s.rate) &&
    (s.model === 'discrete' || s.model === 'continuous') &&
    typeof s.compounds === 'number' &&
    typeof s.inflation === 'number' &&
    typeof s.savedAt === 'number'
  );
}

/** Read saved scenarios. Corrupt entries are dropped, never thrown. */
export function loadScenarios(storage: StorageLike | null | undefined): SavedScenario[] {
  if (!storage) return [];
  let raw: string | null = null;
  try {
    raw = storage.getItem(SCENARIO_STORAGE_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isScenario).slice(0, MAX_SAVED_SCENARIOS);
  } catch {
    return [];
  }
}

/** Persist a scenario list. Returns false when storage is unavailable. */
export function writeScenarios(
  storage: StorageLike | null | undefined,
  scenarios: SavedScenario[],
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(scenarios));
    return true;
  } catch {
    return false;
  }
}

/** Add a scenario, replacing an older one with the same label. */
export function addScenario(
  storage: StorageLike | null | undefined,
  scenario: SavedScenario,
): SavedScenario[] {
  const current = loadScenarios(storage).filter((s) => s.label !== scenario.label);
  const next = [scenario, ...current].slice(0, MAX_SAVED_SCENARIOS);
  writeScenarios(storage, next);
  return next;
}

/** Remove one scenario by id. */
export function removeScenario(
  storage: StorageLike | null | undefined,
  id: string,
): SavedScenario[] {
  const next = loadScenarios(storage).filter((s) => s.id !== id);
  writeScenarios(storage, next);
  return next;
}

/** Remove every saved scenario. */
export function removeAll(storage: StorageLike | null | undefined): SavedScenario[] {
  writeScenarios(storage, []);
  return [];
}

/** Default label for a scenario, e.g. "8% monthly" or "6% continuous". */
export function defaultLabel(
  rate: number,
  model: ScenarioModel,
  compounds: number,
): string {
  const rateText = `${Number.isInteger(rate) ? rate : rate.toFixed(2)}%`;
  if (model === 'continuous') return `${rateText} continuous`;
  if (compounds <= 1) return `${rateText} annual`;
  if (compounds === 12) return `${rateText} monthly`;
  if (compounds === 4) return `${rateText} quarterly`;
  if (compounds === 365) return `${rateText} daily`;
  if (compounds === 52) return `${rateText} weekly`;
  return `${rateText} ×${compounds}/yr`;
}

/**
 * Write a scenario into URL params.
 *
 * Only non-default values are emitted, so a plain 8% annual link stays
 * short: `?rate=8` rather than `?rate=8&model=discrete&compounds=1`.
 */
export function scenarioToParams(scenario: {
  rate: number;
  model: ScenarioModel;
  compounds: number;
  inflation: number;
}): URLSearchParams {
  const params = new URLSearchParams();
  params.set('rate', String(scenario.rate));
  if (scenario.model !== 'discrete') params.set('model', scenario.model);
  if (scenario.model === 'discrete' && scenario.compounds > 1) {
    params.set('compounds', String(scenario.compounds));
  }
  if (scenario.inflation > 0) params.set('inflation', String(scenario.inflation));
  return params;
}

/** Read a scenario back out of URL params. Missing keys keep the defaults. */
export function paramsToScenario(params: URLSearchParams): {
  rate: number;
  model: ScenarioModel;
  compounds: number;
  inflation: number;
} {
  const num = (key: string): number | null => {
    const raw = params.get(key);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const rate = num('rate');
  const modelRaw = params.get('model');
  const compounds = num('compounds');
  const inflation = num('inflation');

  return {
    rate: rate !== null && rate > 0 ? Math.min(100, rate) : 8,
    model: modelRaw === 'continuous' ? 'continuous' : 'discrete',
    compounds: compounds !== null && compounds >= 1 ? Math.floor(compounds) : 1,
    inflation: inflation !== null && inflation > 0 ? inflation : 0,
  };
}

/** Escape a CSV field: quote it when it contains a comma, quote or newline. */
export function csvField(value: string | number): string {
  const text = String(value);
  if (!/[",\n]/.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

/** Join rows into a CSV document (trailing newline included). */
export function toCsv(rows: Array<Array<string | number>>): string {
  return rows.map((row) => row.map(csvField).join(',')).join('\n') + '\n';
}
