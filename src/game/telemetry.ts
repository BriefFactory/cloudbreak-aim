import { rankTierFromScore } from '../lib/branding';
import type { RunSummary } from '../lib/storage';
import { accuracyPercent, medianReactionMs } from './scoring';

export class RunTelemetry {
  score = 0;
  hits = 0;
  shots = 0;
  bestStreak = 0;
  private streak = 0;
  private reactionSamples: number[] = [];

  registerShot(): void {
    this.shots += 1;
  }

  registerMiss(): void {
    this.streak = 0;
  }

  getStreak(): number {
    return this.streak;
  }

  registerHit(points: number, reactionMs?: number): void {
    this.hits += 1;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.score += points;
    if (reactionMs !== undefined && reactionMs > 0) {
      this.reactionSamples.push(reactionMs);
    }
  }

  applyPenalty(points: number): void {
    this.shots += 1;
    this.streak = 0;
    this.score = Math.max(0, this.score - points);
  }

  summary(durationSec: number): RunSummary {
    return {
      score: this.score,
      accuracy: accuracyPercent(this.hits, this.shots),
      medianReactionMs: medianReactionMs(this.reactionSamples),
      bestStreak: this.bestStreak,
      rank: rankTierFromScore(this.score),
      durationSec,
    };
  }

  reset(): void {
    this.score = 0;
    this.hits = 0;
    this.shots = 0;
    this.bestStreak = 0;
    this.streak = 0;
    this.reactionSamples = [];
  }
}