export function getZoomLevelChange(input) {
  if (
    input.type !== 'keyDown' ||
    !input.control ||
    input.alt ||
    input.meta
  ) {
    return 0;
  }
  if (input.code === 'NumpadAdd' || input.key === '+' || input.key === '=') {
    return 1;
  }
  if (input.code === 'NumpadSubtract' || input.key === '-') {
    return -1;
  }
  return 0;
}
