import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEmbedConfig } from './embedBridge.ts';

test('parseEmbedConfig returns defaults for empty query', () => {
  assert.deepEqual(parseEmbedConfig(''), {
    isEmbedded: false,
    modeId: null,
    era: undefined,
  });
});

test('parseEmbedConfig parses embed flag, mode id, and history era', () => {
  assert.deepEqual(parseEmbedConfig('?embed=1&mode=4&era=ww2'), {
    isEmbedded: true,
    modeId: 4,
    era: 'ww2',
  });
  assert.deepEqual(parseEmbedConfig('?embed=true&mode=1'), {
    isEmbedded: true,
    modeId: 1,
    era: undefined,
  });
});

test('parseEmbedConfig ignores invalid mode and era values', () => {
  assert.deepEqual(parseEmbedConfig('?embed=0&mode=abc&era=ww3'), {
    isEmbedded: false,
    modeId: null,
    era: undefined,
  });
});
