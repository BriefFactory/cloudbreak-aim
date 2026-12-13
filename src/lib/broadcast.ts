import type { DailyStats, LeaderboardEntry } from './storage';

const CHANNEL_NAME = 'cloudbreak-aim-sync';

export type CloudbreakMessage =
  | { type: 'leaderboard'; entries: LeaderboardEntry[]; stats: DailyStats }
  | {
      type: 'live-status';
      status: string;
      phaseLabel: string;
      elapsedSec: number;
    }
  | { type: 'ping' };

export class CloudbreakBus {
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
    }
  }

  publish(message: CloudbreakMessage): void {
    this.channel?.postMessage(message);
  }

  subscribe(handler: (message: CloudbreakMessage) => void): () => void {
    if (!this.channel) return () => undefined;
    const listener = (event: MessageEvent<CloudbreakMessage>) => {
      handler(event.data);
    };
    this.channel.addEventListener('message', listener);
    return () => this.channel?.removeEventListener('message', listener);
  }

  close(): void {
    this.channel?.close();
    this.channel = null;
  }
}