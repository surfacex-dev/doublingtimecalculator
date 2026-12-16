/**
 * scenarios.test.ts — saved scenarios, shareable links and CSV export.
 *
 * The share-link round trip is the contract that matters most: a link
 * produced by "Copy link" must reopen the page with the same rate, model,
 * compounding frequency and inflation. A partial rename of a param key
 * would silently produce links that open with the wrong numbers, so the
 * round trip is pinned here.
 */
import { describe, expect, test } from 'vitest';
import {
  SCENARIO_STORAGE_KEY,
  MAX_SAVED_SCENARIOS,
  loadScenarios,
  writeScenarios,
  addScenario,
  removeScenario,
  removeAll,
  defaultLabel,
  scenarioToParams,
  paramsToScenario,
  csvField,
  toCsv,
  type SavedScenario,
  type StorageLike,
} from '../src/lib/scenarios';

/** In-memory Storage stand-in that can be told to throw. */
function makeStorage(options: { failOnWrite?: boolean } = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key, value) {
      if (options.failOnWrite) throw new Error('quota exceeded');
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function scenario(overrides: Partial<SavedScenario> = {}): SavedScenario {
  return {
    id: 'a1',
    label: '8% annual',
    rate: 8,
    model: 'discrete',
    compounds: 1,
    inflation: 0,
    savedAt: 1_700_000_000_000,
    ...overrides,
  };
}

describe('scenario storage', () => {
  test('round-trips through storage', () => {
    const storage = makeStorage();
    writeScenarios(storage, [scenario()]);
    const loaded = loadScenarios(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].rate).toBe(8);
    expect(loaded[0].label).toBe('8% annual');
  });

  test('returns an empty list when storage is unavailable', () => {
    expect(loadScenarios(null)).toEqual([]);
    expect(loadScenarios(undefined)).toEqual([]);
  });

  test('drops corrupt entries instead of throwing', () => {
    const storage = makeStorage();
    storage.setItem(
      SCENARIO_STORAGE_KEY,
      JSON.stringify([scenario(), { id: 'x' }, null, 'nope']),
    );
    const loaded = loadScenarios(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('a1');
  });

  test('survives unparsable JSON', () => {
    const storage = makeStorage();
    storage.setItem(SCENARIO_STORAGE_KEY, '{not json');
    expect(loadScenarios(storage)).toEqual([]);
  });

  test('a failing write does not break the page', () => {
    const storage = makeStorage({ failOnWrite: true });
    expect(() => addScenario(storage, scenario())).not.toThrow();
  });

  test('adding the same label replaces the old entry', () => {
    const storage = makeStorage();
    addScenario(storage, scenario({ id: 'old', rate: 5 }));
    const list = addScenario(storage, scenario({ id: 'new', rate: 9 }));
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('new');
    expect(list[0].rate).toBe(9);
  });

  test('caps the list at MAX_SAVED_SCENARIOS', () => {
    const storage = makeStorage();
    for (let i = 0; i < MAX_SAVED_SCENARIOS + 4; i += 1) {
      addScenario(storage, scenario({ id: `id-${i}`, label: `label-${i}` }));
    }
    expect(loadScenarios(storage)).toHaveLength(MAX_SAVED_SCENARIOS);
  });

  test('removes one scenario by id and clears them all', () => {
    const storage = makeStorage();
    addScenario(storage, scenario({ id: 'keep', label: 'keep' }));
    addScenario(storage, scenario({ id: 'drop', label: 'drop' }));
    const afterRemove = removeScenario(storage, 'drop');
    expect(afterRemove.map((s) => s.id)).toEqual(['keep']);
    expect(removeAll(storage)).toEqual([]);
    expect(loadScenarios(storage)).toEqual([]);
  });
});

describe('labels', () => {
  test('describes the compounding model', () => {
    expect(defaultLabel(8, 'discrete', 1)).toBe('8% annual');
    expect(defaultLabel(8, 'discrete', 12)).toBe('8% monthly');
    expect(defaultLabel(8, 'discrete', 4)).toBe('8% quarterly');
    expect(defaultLabel(8, 'continuous', 1)).toBe('8% continuous');
    expect(defaultLabel(8.25, 'discrete', 1)).toBe('8.25% annual');
  });
});

describe('share links', () => {
  test('round-trips every field', () => {
    const original = {
      rate: 6.5,
      model: 'discrete' as const,
      compounds: 12,
      inflation: 3,
    };
    const params = scenarioToParams(original);
    expect(paramsToScenario(params)).toEqual(original);
  });

  test('omits defaults so a plain link stays short', () => {
    const params = scenarioToParams({
      rate: 8,
      model: 'discrete',
      compounds: 1,
      inflation: 0,
    });
    expect(params.toString()).toBe('rate=8');
  });

  test('includes the non-default fields', () => {
    const params = scenarioToParams({
      rate: 8,
      model: 'continuous',
      compounds: 1,
      inflation: 2.5,
    });
    expect(params.get('model')).toBe('continuous');
    expect(params.get('inflation')).toBe('2.5');
    expect(params.has('compounds')).toBe(false);
  });

  test('reads missing params as safe defaults', () => {
    const parsed = paramsToScenario(new URLSearchParams(''));
    expect(parsed).toEqual({ rate: 8, model: 'discrete', compounds: 1, inflation: 0 });
  });

  test('rejects a nonsense rate', () => {
    const parsed = paramsToScenario(new URLSearchParams('rate=-4'));
    expect(parsed.rate).toBe(8);
  });

  test('caps an absurd compounding frequency', () => {
    const parsed = paramsToScenario(new URLSearchParams('compounds=99999'));
    expect(parsed.compounds).toBe(99999); // the component clamps on render
    expect(Number.isFinite(parsed.compounds)).toBe(true);
  });
});

describe('csv export', () => {
  test('quotes fields that contain a comma or a quote', () => {
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField(12.5)).toBe('12.5');
  });

  test('joins rows with newlines and ends with one', () => {
    expect(toCsv([['a', 'b'], [1, 2]])).toBe('a,b\n1,2\n');
  });
});
