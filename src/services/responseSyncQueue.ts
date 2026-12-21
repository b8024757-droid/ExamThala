// ============================================================================
// Per-Question Sequenced Response Synchronization Queue
// - Ensures rapid answer changes for the same question are sent sequentially
//   and stale out-of-order responses never overwrite a newer selection.
// - Tracks pending saves and failed questions honestly (no simulated offline mode).
// - Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

import type { SaveAttemptResponseRequest } from '../types/cbtApi.ts';

export interface SyncQueueCallbacks {
  onStatusChange?: (state: {
    pendingCount: number;
    failedQuestionIds: string[];
    lastError: string | null;
  }) => void;
  onAttemptLocked?: () => void;
}

export interface QueuedResponseSave {
  questionId: string;
  payload: SaveAttemptResponseRequest;
  seq: number;
}

export function createResponseSyncQueue(
  sender: (questionId: string, payload: SaveAttemptResponseRequest) => Promise<unknown>,
  isAttemptLockedError: (err: unknown) => boolean = () => false,
  callbacks: SyncQueueCallbacks = {}
) {
  let seqCounter = 0;
  const latestSeqByQuestion = new Map<string, number>();
  const latestPayloadByQuestion = new Map<string, SaveAttemptResponseRequest>();
  const inFlightByQuestion = new Map<string, Promise<void>>();
  const failedByQuestion = new Map<string, string>();
  let pendingCount = 0;
  let lastError: string | null = null;
  let disposed = false;

  const emit = () => {
    callbacks.onStatusChange?.({
      pendingCount,
      failedQuestionIds: Array.from(failedByQuestion.keys()),
      lastError,
    });
  };

  const runQuestionLoop = async (questionId: string) => {
    while (!disposed) {
      const payload = latestPayloadByQuestion.get(questionId);
      const targetSeq = latestSeqByQuestion.get(questionId) ?? 0;
      if (!payload) break;

      latestPayloadByQuestion.delete(questionId);
      pendingCount += 1;
      emit();

      try {
        await sender(questionId, payload);
        // Only clear error if no newer save superseded this one while in-flight.
        if ((latestSeqByQuestion.get(questionId) ?? 0) === targetSeq) {
          failedByQuestion.delete(questionId);
          if (failedByQuestion.size === 0) {
            lastError = null;
          }
        }
      } catch (err) {
        if (isAttemptLockedError(err)) {
          latestPayloadByQuestion.clear();
          failedByQuestion.clear();
          lastError = null;
          pendingCount = Math.max(0, pendingCount - 1);
          emit();
          callbacks.onAttemptLocked?.();
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Unable to save response to the server.';
        if ((latestSeqByQuestion.get(questionId) ?? 0) === targetSeq) {
          failedByQuestion.set(questionId, message);
          lastError = message;
        }
      } finally {
        pendingCount = Math.max(0, pendingCount - 1);
        emit();
      }
    }
  };

  return {
    enqueue(questionId: string, payload: SaveAttemptResponseRequest): number {
      seqCounter += 1;
      const seq = seqCounter;
      latestSeqByQuestion.set(questionId, seq);
      latestPayloadByQuestion.set(questionId, payload);

      if (!inFlightByQuestion.has(questionId)) {
        const promise = runQuestionLoop(questionId).finally(() => {
          inFlightByQuestion.delete(questionId);
          // If a new save arrived right before deletion, start a fresh loop.
          if (!disposed && latestPayloadByQuestion.has(questionId)) {
            const next = runQuestionLoop(questionId).finally(() => {
              inFlightByQuestion.delete(questionId);
            });
            inFlightByQuestion.set(questionId, next);
          }
        });
        inFlightByQuestion.set(questionId, promise);
      }

      return seq;
    },

    getLatestSeq(questionId: string): number {
      return latestSeqByQuestion.get(questionId) ?? 0;
    },

    isLatestSeq(questionId: string, seq: number): boolean {
      return (latestSeqByQuestion.get(questionId) ?? 0) === seq;
    },

    async flushAll(): Promise<void> {
      while (inFlightByQuestion.size > 0) {
        await Promise.allSettled(Array.from(inFlightByQuestion.values()));
      }
    },

    getSnapshot() {
      return {
        pendingCount,
        failedQuestionIds: Array.from(failedByQuestion.keys()),
        lastError,
      };
    },

    dispose() {
      disposed = true;
      latestPayloadByQuestion.clear();
    },
  };
}
