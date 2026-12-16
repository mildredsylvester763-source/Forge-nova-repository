// ============================================================================
// FILE: /apps/api/src/common/keyed-lock.ts
// ============================================================================
// Runs async work one at a time per key, so two simultaneous requests for the
// same key (the same organization and cost driver, say) cannot both read the
// same running total and both slip under a limit.
//
// Honest limit: this serializes work inside ONE running instance. Two
// separate instances can still race; closing that fully needs a database
// lock.

export class KeyedLock {
  private readonly tails = new Map<string, Promise<unknown>>();

  async run<T>(key: string, work: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => gate);
    this.tails.set(key, tail);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.tails.get(key) === tail) this.tails.delete(key);
    }
  }
}
