// ---------------------------------------------------------------------------
// EventBus — generic typed pub/sub for internal events
// ---------------------------------------------------------------------------

/**
 * A lightweight, typed event bus.
 *
 * @typeParam T - A record mapping event names to their payload types.
 *
 * @example
 * ```ts
 * interface AppEvents {
 *   select: { itemId: string };
 *   change: { plan: FloorPlanData };
 * }
 *
 * const bus = new EventBus<AppEvents>();
 * const unsub = bus.on('select', (data) => console.log(data.itemId));
 * bus.emit('select', { itemId: '42' });
 * unsub(); // stop listening
 * ```
 */
export class EventBus<T extends { [K in keyof T]: unknown }> {
  private listeners = new Map<keyof T, Set<(data: never) => void>>();

  /**
   * Register a handler for a given event.
   *
   * @returns An unsubscribe function that removes the handler when called.
   */
  on<K extends keyof T>(event: K, handler: (data: T[K]) => void): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as (data: never) => void);

    return () => {
      this.off(event, handler);
    };
  }

  /**
   * Remove a previously registered handler for a given event.
   *
   * If the handler is not found (or no handlers exist for the event), this
   * is a no-op.
   */
  off<K extends keyof T>(event: K, handler: (data: T[K]) => void): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(handler as (data: never) => void);
    }
  }

  /**
   * Emit an event, calling every registered handler with the given data.
   *
   * If no handlers are registered for the event, this is a no-op.
   */
  emit<K extends keyof T>(event: K, data: T[K]): void {
    const set = this.listeners.get(event);
    if (set) {
      for (const handler of set) {
        (handler as (data: T[K]) => void)(data);
      }
    }
  }
}
