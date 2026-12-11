import { describe, expect, it, vi } from 'vitest';
import { notifyFamiliesChanged } from './family-events';

describe('notifyFamiliesChanged', () => {
  // notifies independently mounted family interfaces after a change
  it('dispatches the family refresh event', () => {
    const listener = vi.fn();
    window.addEventListener('families:changed', listener);

    notifyFamiliesChanged();

    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener('families:changed', listener);
  });
});
