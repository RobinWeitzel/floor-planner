// ---------------------------------------------------------------------------
// EventBus tests
// ---------------------------------------------------------------------------

import { describe, it, expect, vi } from 'vitest';
import { EventBus } from './EventBus';

// Define an event map for testing
interface TestEvents {
  click: { x: number; y: number };
  resize: { width: number; height: number };
  reset: undefined;
}

describe('EventBus', () => {
  it('bus.on(event, handler) registers handler; bus.emit(event, data) calls it with data', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();

    bus.on('click', handler);
    bus.emit('click', { x: 10, y: 20 });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ x: 10, y: 20 });
  });

  it('multiple handlers on same event all fire', () => {
    const bus = new EventBus<TestEvents>();
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    const handler3 = vi.fn();

    bus.on('resize', handler1);
    bus.on('resize', handler2);
    bus.on('resize', handler3);

    bus.emit('resize', { width: 800, height: 600 });

    expect(handler1).toHaveBeenCalledTimes(1);
    expect(handler2).toHaveBeenCalledTimes(1);
    expect(handler3).toHaveBeenCalledTimes(1);

    // All receive the same payload
    expect(handler1).toHaveBeenCalledWith({ width: 800, height: 600 });
    expect(handler2).toHaveBeenCalledWith({ width: 800, height: 600 });
    expect(handler3).toHaveBeenCalledWith({ width: 800, height: 600 });
  });

  it('bus.off(event, handler) removes specific handler', () => {
    const bus = new EventBus<TestEvents>();
    const kept = vi.fn();
    const removed = vi.fn();

    bus.on('click', kept);
    bus.on('click', removed);

    bus.off('click', removed);

    bus.emit('click', { x: 5, y: 5 });

    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
  });

  it('bus.on() returns an unsubscribe function', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();

    const unsubscribe = bus.on('click', handler);

    bus.emit('click', { x: 1, y: 2 });
    expect(handler).toHaveBeenCalledTimes(1);

    // Unsubscribe
    unsubscribe();

    bus.emit('click', { x: 3, y: 4 });
    // Should still be 1, not 2
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('unknown events do not throw', () => {
    const bus = new EventBus<TestEvents>();

    // Emitting an event with no listeners should not throw
    expect(() => bus.emit('click', { x: 0, y: 0 })).not.toThrow();
    expect(() => bus.emit('resize', { width: 0, height: 0 })).not.toThrow();

    // Removing a handler from an event that has no listeners should not throw
    expect(() => bus.off('click', vi.fn())).not.toThrow();
  });

  it('handlers receive correct typed payload', () => {
    const bus = new EventBus<TestEvents>();

    const clickHandler = vi.fn<(data: TestEvents['click']) => void>();
    const resizeHandler = vi.fn<(data: TestEvents['resize']) => void>();

    bus.on('click', clickHandler);
    bus.on('resize', resizeHandler);

    bus.emit('click', { x: 42, y: 99 });
    bus.emit('resize', { width: 1920, height: 1080 });

    expect(clickHandler).toHaveBeenCalledWith({ x: 42, y: 99 });
    expect(resizeHandler).toHaveBeenCalledWith({ width: 1920, height: 1080 });

    // The click handler should NOT have been called with resize data
    expect(clickHandler).toHaveBeenCalledTimes(1);
    expect(resizeHandler).toHaveBeenCalledTimes(1);
  });
});
