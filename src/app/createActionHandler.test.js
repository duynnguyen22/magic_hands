import { describe, expect, it, vi } from 'vitest';
import { createActionHandler } from './createActionHandler.js';

/** Just enough collaborators for the card actions; anything else would throw if touched. */
function setup({ phase = 'building', isPickerOpen = false } = {}) {
  const card = { phase, acceptsGestures: true, exit: vi.fn() };
  let pickerOpen = isPickerOpen;
  const closePicker = vi.fn(() => {
    const wasOpen = pickerOpen;
    pickerOpen = false;
    return wasOpen;
  });
  const dispatch = createActionHandler({ card, openPicker: vi.fn(), closePicker, toast: { show: vi.fn() } });
  return { card, closePicker, dispatch };
}

describe('createActionHandler: cardExit', () => {
  it('leaves the card when no picker is open', () => {
    const { card, dispatch } = setup();
    dispatch({ type: 'cardExit' });
    expect(card.exit).toHaveBeenCalledTimes(1);
  });

  it('only closes the layout picker when it is open mid-card', () => {
    const { card, closePicker, dispatch } = setup({ isPickerOpen: true });
    dispatch({ type: 'cardExit' });
    expect(closePicker).toHaveBeenCalledTimes(1);
    expect(card.exit).not.toHaveBeenCalled();
    dispatch({ type: 'cardExit' }); // a second Esc then leaves the card
    expect(card.exit).toHaveBeenCalledTimes(1);
  });
});
