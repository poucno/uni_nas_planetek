import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEmbedConfig } from './embedBridge.ts';

test('parseEmbedConfig returns defaults for empty query', () => {
  assert.deepEqual(parseEmbedConfig(''), {
    isEmbedded: false,
    modeId: null,
    era: undefined,
    isCustom: false,
  });
});

test('parseEmbedConfig parses embed flag, mode id, history era, and custom flag', () => {
  assert.deepEqual(parseEmbedConfig('?embed=1&mode=4&era=ww2'), {
    isEmbedded: true,
    modeId: 4,
    era: 'ww2',
    isCustom: false,
  });
  assert.deepEqual(parseEmbedConfig('?embed=true&custom=1'), {
    isEmbedded: true,
    modeId: null,
    era: undefined,
    isCustom: true,
  });
});

test('parseEmbedConfig ignores invalid mode and era values', () => {
  assert.deepEqual(parseEmbedConfig('?embed=0&mode=abc&era=ww3'), {
    isEmbedded: false,
    modeId: null,
    era: undefined,
    isCustom: false,
  });
});
