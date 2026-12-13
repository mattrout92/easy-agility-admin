// Withdrawing and reinstating a competitor's runs: the types the API returns
// and the wording the dialogs use. No network calls here, so it tests alone.

/** One class a competitor (handler and dog) is entered in at the show. */
export type RingRun = {
  entry_id: number;
  class_id: number;
  class_name: string;
  withdrawn: boolean;
  queued: boolean;
  has_result: boolean;
};

/**
 * GET /shows/{show}/entries/{entry}/runs, and the reply to a withdraw or
 * reinstate. class_id is the class of the entry asked about; changed counts
 * the runs a withdraw or reinstate changed.
 */
export type RingRuns = {
  entry_id: number;
  class_id: number;
  partnership: string;
  runs: RingRun[];
  changed: number;
};

/** A withdraw or reinstate waiting for the admin to confirm it. */
export type RunChange = {
  entryId: number;
  withdraw: boolean;
  allRuns: boolean;
  who: string;
  /** The classes it changes, for the confirmation. */
  classNames: string[];
};

export type RunStatus = "result" | "withdrawn" | "queued" | "to-run";

export const runStatus = (run: RingRun): RunStatus =>
  run.has_result
    ? "result"
    : run.withdrawn
      ? "withdrawn"
      : run.queued
        ? "queued"
        : "to-run";

/** Runs that can still be withdrawn: not withdrawn, and not run yet. */
export const withdrawableRuns = (runs: RingRun[]) =>
  runs.filter((r) => !r.withdrawn && !r.has_result);

export const withdrawRun = (who: string, run: RingRun): RunChange => ({
  entryId: run.entry_id,
  withdraw: true,
  allRuns: false,
  who,
  classNames: [run.class_name],
});

/** Every run still to come, or null when there is none. */
export const withdrawAllRuns = (
  who: string,
  runs: RingRuns,
): RunChange | null => {
  const open = withdrawableRuns(runs.runs);
  if (open.length === 0) return null;
  return {
    entryId: runs.entry_id,
    withdraw: true,
    allRuns: true,
    who,
    classNames: open.map((r) => r.class_name),
  };
};

export const reinstateRun = (
  who: string,
  entryId: number,
  className: string,
): RunChange => ({
  entryId,
  withdraw: false,
  allRuns: false,
  who,
  classNames: [className],
});

/** "A", "A or B", "A, B or C". */
export const listNames = (names: string[], joiner = "or") =>
  names.length <= 1
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} ${joiner} ${names[names.length - 1]}`;

const runs = (n: number) => (n === 1 ? "1 run" : `${n} runs`);

/** The confirmation's title, message and button. */
export const confirmCopy = (change: RunChange) => {
  const classes = listNames(change.classNames);
  if (!change.withdraw) {
    return {
      title: `Reinstate in ${classes}?`,
      body:
        `${change.who} will go back into ${classes} in their running order. ` +
        "They won't be queued: queue them as usual when it's their turn.",
      action: "Reinstate",
    };
  }
  const n = change.classNames.length;
  // Several runs are counted in the title; one is named.
  const many = change.allRuns && n > 1;
  return {
    title: many ? `Withdraw from ${runs(n)}?` : `Withdraw from ${classes}?`,
    body:
      `${change.who} won't be called in ${classes}, and will come off the queue if they're on it. ` +
      (change.allRuns ? "Runs that have a result keep it. " : "") +
      "No refund is made. You can reinstate " +
      (n === 1 ? "the run" : "each run") +
      " later.",
    action: many ? `Withdraw from ${runs(n)}` : "Withdraw",
  };
};

/** The snackbar once the server has made the change. */
export const doneMessage = (change: RunChange, changed: number) => {
  if (change.withdraw) {
    if (changed === 0) return `${change.who} was already withdrawn.`;
    return change.allRuns
      ? `Withdrew ${change.who} from ${runs(changed)}.`
      : `Withdrew ${change.who} from ${listNames(change.classNames)}.`;
  }
  if (changed === 0) return `${change.who} wasn't withdrawn.`;
  return `Reinstated ${change.who} in ${listNames(change.classNames)}.`;
};

/** The server's own message (such as "This run already has a result"), if it sent one. */
export const apiError = (err: unknown, fallback: string): string => {
  const message = (err as { response?: { data?: { error?: unknown } } })
    ?.response?.data?.error;
  return typeof message === "string" && message ? message : fallback;
};
