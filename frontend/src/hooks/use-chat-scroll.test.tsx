import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useChatScroll } from './use-chat-scroll';

describe('useChatScroll', () => {
  // scrolls the attached message container to its latest content
  it('scrolls an attached container to the bottom', () => {
    const { result } = renderHook(() => useChatScroll());
    const container = document.createElement('div');
    Object.defineProperty(container, 'scrollHeight', { value: 480 });
    container.scrollTo = vi.fn();
    result.current.containerRef.current = container;

    act(() => result.current.scrollToBottom());

    expect(container.scrollTo).toHaveBeenCalledWith({
      top: 480,
      behavior: 'smooth',
    });
  });

  // safely ignores scroll requests before a container mounts
  it('does nothing without an attached container', () => {
    const { result } = renderHook(() => useChatScroll());

    expect(() => result.current.scrollToBottom()).not.toThrow();
  });
});
