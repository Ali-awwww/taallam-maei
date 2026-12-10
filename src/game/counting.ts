// Counting session logic (spec S3 / SC3): tap each item once; tapping all
// completes the lesson. Pure logic, no DOM.
export interface TapResult {
  counted: boolean;
  count: number;
  complete: boolean;
}

export class CountingSession {
  private readonly counted = new Set<number>();

  constructor(private readonly total: number) {}

  tap(index: number): TapResult {
    if (index < 0 || index >= this.total) {
      return { counted: false, count: this.counted.size, complete: this.isComplete() };
    }
    if (this.counted.has(index)) {
      return { counted: false, count: this.counted.size, complete: this.isComplete() };
    }
    this.counted.add(index);
    return { counted: true, count: this.counted.size, complete: this.isComplete() };
  }

  countedCount(): number {
    return this.counted.size;
  }

  isComplete(): boolean {
    return this.counted.size >= this.total;
  }

  isCounted(index: number): boolean {
    return this.counted.has(index);
  }
}
