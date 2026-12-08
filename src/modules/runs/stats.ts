/**
 * Squad stats, pure part. Only what runs still hold, so "the last 30 days" (runs are
 * deleted after that). Counts runs and orders, never people (dignity), and nothing
 * about money (privacy).
 */
export interface RunnerRow {
  userId: string | null;
  displayName: string;
}

export interface RunnerTally {
  displayName: string;
  runs: number;
}

/** Runs per runner, most first. Accounts are matched by id; guests by the name they typed. */
export function tallyRunners(rows: RunnerRow[], limit = 5): RunnerTally[] {
  const byKey = new Map<string, RunnerTally>();
  for (const r of rows) {
    const key = r.userId ? `u:${r.userId}` : `n:${r.displayName.trim().toLowerCase()}`;
    const t = byKey.get(key) ?? { displayName: r.displayName, runs: 0 };
    t.runs++;
    byKey.set(key, t);
  }
  return [...byKey.values()].sort((a, b) => b.runs - a.runs || a.displayName.localeCompare(b.displayName)).slice(0, limit);
}
