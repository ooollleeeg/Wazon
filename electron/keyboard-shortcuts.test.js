import assert from 'node:assert/strict';
import { it } from 'node:test';
import { getZoomLevelChange } from './keyboard-shortcuts.js';

it('supports Ctrl plus and minus on the numeric keypad and main keyboard', () => {
  assert.equal(
    getZoomLevelChange({
      type: 'keyDown',
      control: true,
      code: 'NumpadAdd',
      key: '+',
    }),
    1,
  );
  assert.equal(
    getZoomLevelChange({
      type: 'keyDown',
      control: true,
      code: 'NumpadSubtract',
      key: '-',
    }),
    -1,
  );
  assert.equal(
    getZoomLevelChange({ type: 'keyDown', control: true, key: '=' }),
    1,
  );
  assert.equal(
    getZoomLevelChange({ type: 'keyDown', control: true, key: '-' }),
    -1,
  );
});

it('does not zoom for unmodified keys or unrelated shortcuts', () => {
  assert.equal(
    getZoomLevelChange({ type: 'keyDown', control: false, key: '+' }),
    0,
  );
  assert.equal(
    getZoomLevelChange({
      type: 'keyDown',
      control: true,
      alt: true,
      code: 'NumpadAdd',
    }),
    0,
  );
  assert.equal(
    getZoomLevelChange({ type: 'keyUp', control: true, code: 'NumpadAdd' }),
    0,
  );
});
