import { describe, expect, it } from 'vitest';
import { LETTERS } from '../../src/content/letters';
import { MatchingGame } from '../../src/game/matching';

const alif = LETTERS[0];
const others = LETTERS.slice(1);

describe('MatchingGame (SC2)', () => {
  it('has 3 rounds; each round offers the target plus 2 distractors', () => {
    const game = new MatchingGame(alif, others);
    expect(game.totalRounds).toBe(3);
    for (let r = 0; r < 3; r++) {
      const round = game.currentRound();
      expect(round.options).toHaveLength(3);
      expect(round.options.map((o) => o.id)).toContain('alif');
      expect(new Set(round.options.map((o) => o.id)).size).toBe(3);
      game.answer('alif');
    }
    expect(game.isComplete()).toBe(true);
  });

  it('a correct answer advances to the next round', () => {
    const game = new MatchingGame(alif, others);
    const res = game.answer('alif');
    expect(res.correct).toBe(true);
    expect(res.gameComplete).toBe(false);
    expect(game.roundIndex).toBe(1);
    expect(game.correctCount).toBe(1);
  });

  it('a wrong answer does NOT advance and shows try-again (no punishment)', () => {
    const game = new MatchingGame(alif, others);
    const wrongId = game.currentRound().options.find((o) => o.id !== 'alif')!.id;
    const res = game.answer(wrongId);
    expect(res.correct).toBe(false);
    expect(res.tryAgain).toBe(true);
    expect(game.roundIndex).toBe(0);
    expect(game.correctCount).toBe(0);
    expect(game.wrongCount).toBe(1);
  });

  it('3 correct answers complete the game', () => {
    const game = new MatchingGame(alif, others);
    let last = game.answer('alif');
    last = game.answer('alif');
    last = game.answer('alif');
    expect(last.gameComplete).toBe(true);
    expect(game.isComplete()).toBe(true);
  });

  it('answering after completion is a no-op', () => {
    const game = new MatchingGame(alif, others);
    game.answer('alif');
    game.answer('alif');
    game.answer('alif');
    const res = game.answer('alif');
    expect(res.gameComplete).toBe(true);
    expect(game.correctCount).toBe(3);
  });

  it('rounds use different distractor pairs (not the same 2 every time)', () => {
    const game = new MatchingGame(alif, others, () => 0.5);
    const pairs = new Set<string>();
    for (let r = 0; r < 3; r++) {
      const ids = game
        .currentRound()
        .options.filter((o) => o.id !== 'alif')
        .map((o) => o.id)
        .sort()
        .join(',');
      pairs.add(ids);
      game.answer('alif');
    }
    expect(pairs.size).toBe(3);
  });

  it('distractors are shuffled per game, not a fixed rotation (F17)', () => {
    // A seeded random makes the shuffle deterministic: same seed -> same
    // game, different seed -> a different game.
    const seeded = (seed: number): (() => number) => {
      let s = seed;
      return () => {
        s = (s * 1103515245 + 12345) % 2147483648;
        return s / 2147483648;
      };
    };
    const a1 = new MatchingGame(alif, others, seeded(7));
    const a2 = new MatchingGame(alif, others, seeded(7));
    const b = new MatchingGame(alif, others, seeded(99));
    const roundsOf = (g: MatchingGame): string =>
      [0, 1, 2]
        .map(() => {
          const ids = g.currentRound().options.map((o) => o.id).join(',');
          g.answer('alif');
          return ids;
        })
        .join('|');
    expect(roundsOf(a1)).toBe(roundsOf(a2));
    expect(roundsOf(b)).not.toBe(roundsOf(a1));
  });
});
