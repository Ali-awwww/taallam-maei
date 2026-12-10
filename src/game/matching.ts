// Matching game logic (spec S2 / SC2): 3 rounds, correct advances,
// wrong shows «حاول مرة أخرى» and does not advance. Pure logic, no DOM.
import type { LetterItem } from '../content/types';

export interface MatchingRound {
  target: LetterItem;
  options: LetterItem[];
}

export interface AnswerResult {
  correct: boolean;
  tryAgain: boolean;
  gameComplete: boolean;
}

export class MatchingGame {
  readonly totalRounds = 3;
  roundIndex = 0;
  correctCount = 0;
  wrongCount = 0;

  private readonly rounds: MatchingRound[];

  constructor(
    private readonly target: LetterItem,
    distractors: LetterItem[],
    private readonly random: () => number = Math.random,
  ) {
    if (distractors.length < 6) throw new Error('MatchingGame needs at least 6 distractors');
    // Shuffled distractors (F17): every game picks different pairs in a
    // different order — the old fixed rotation repeated the same game.
    const shuffled = [...distractors];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    this.rounds = [0, 1, 2].map((r) => {
      const d1 = shuffled[(r * 2) % shuffled.length];
      const d2 = shuffled[(r * 2 + 1) % shuffled.length];
      const options = [this.target, d1, d2];
      // Shuffle the option order per round so the answer is not always first.
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      return { target: this.target, options };
    });
  }

  currentRound(): MatchingRound {
    return this.rounds[Math.min(this.roundIndex, this.totalRounds - 1)];
  }

  answer(itemId: string): AnswerResult {
    if (this.isComplete()) return { correct: true, tryAgain: false, gameComplete: true };
    if (itemId === this.target.id) {
      this.correctCount++;
      this.roundIndex++;
      return { correct: true, tryAgain: false, gameComplete: this.isComplete() };
    }
    this.wrongCount++;
    return { correct: false, tryAgain: true, gameComplete: false };
  }

  isComplete(): boolean {
    return this.correctCount >= this.totalRounds;
  }
}
