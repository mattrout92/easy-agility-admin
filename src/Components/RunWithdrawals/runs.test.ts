import {
  apiError,
  confirmCopy,
  doneMessage,
  listNames,
  reinstateRun,
  RingRun,
  RingRuns,
  runStatus,
  withdrawAllRuns,
  withdrawableRuns,
  withdrawRun,
} from "./runs";

const run = (over: Partial<RingRun>): RingRun => ({
  entry_id: 1,
  class_id: 10,
  class_name: "Agility 1",
  withdrawn: false,
  queued: false,
  has_result: false,
  ...over,
});

const ann: RingRuns = {
  entry_id: 100,
  class_id: 10,
  partnership: "Ann Smith and Rex",
  changed: 0,
  runs: [
    run({ entry_id: 100, class_id: 10, class_name: "Agility 1", queued: true }),
    run({ entry_id: 101, class_id: 11, class_name: "Jumping 1", has_result: true }),
    run({ entry_id: 104, class_id: 13, class_name: "Jumping 2", withdrawn: true }),
    run({ entry_id: 102, class_id: 12, class_name: "Agility 2" }),
  ],
};

test("runStatus puts a result first, then withdrawn, then queued", () => {
  expect(ann.runs.map(runStatus)).toEqual(["queued", "result", "withdrawn", "to-run"]);
  expect(runStatus(run({ has_result: true, withdrawn: true }))).toBe("result");
  expect(runStatus(run({ withdrawn: true, queued: true }))).toBe("withdrawn");
});

test("only runs without a result that aren't withdrawn can be withdrawn", () => {
  expect(withdrawableRuns(ann.runs).map((r) => r.class_id)).toEqual([10, 12]);
});

test("withdraw all names every run still to come", () => {
  expect(withdrawAllRuns("Ann", ann)).toEqual({
    entryId: 100,
    withdraw: true,
    allRuns: true,
    who: "Ann",
    classNames: ["Agility 1", "Agility 2"],
  });
  const done = { ...ann, runs: ann.runs.filter((r) => r.withdrawn || r.has_result) };
  expect(withdrawAllRuns("Ann", done)).toBeNull();
});

test("withdrawRun and reinstateRun act on one run", () => {
  expect(withdrawRun("Ann", ann.runs[3])).toEqual({
    entryId: 102,
    withdraw: true,
    allRuns: false,
    who: "Ann",
    classNames: ["Agility 2"],
  });
  expect(reinstateRun("Ann", 104, "Jumping 2")).toEqual({
    entryId: 104,
    withdraw: false,
    allRuns: false,
    who: "Ann",
    classNames: ["Jumping 2"],
  });
});

test("listNames", () => {
  expect(listNames([])).toBe("");
  expect(listNames(["A"])).toBe("A");
  expect(listNames(["A", "B"])).toBe("A or B");
  expect(listNames(["A", "B", "C"])).toBe("A, B or C");
});

test("the confirmation says what happens, and that nothing is refunded", () => {
  const one = confirmCopy(withdrawRun("Ann", ann.runs[0]));
  expect(one.title).toBe("Withdraw from Agility 1?");
  expect(one.body).toMatch(/won't be called in Agility 1/);
  expect(one.body).toMatch(/come off the queue/);
  expect(one.body).toMatch(/No refund/);
  expect(one.body).toMatch(/reinstate the run later/);
  expect(one.action).toBe("Withdraw");

  const all = confirmCopy(withdrawAllRuns("Ann", ann)!);
  expect(all.title).toBe("Withdraw from 2 runs?");
  expect(all.body).toMatch(/Agility 1 or Agility 2/);
  expect(all.body).toMatch(/keep it/);
  expect(all.action).toBe("Withdraw from 2 runs");

  const lastOne = confirmCopy({ ...withdrawAllRuns("Ann", ann)!, classNames: ["Agility 2"] });
  expect(lastOne.title).toBe("Withdraw from Agility 2?");
  expect(lastOne.action).toBe("Withdraw");

  const back = confirmCopy(reinstateRun("Ann", 104, "Jumping 2"));
  expect(back.title).toBe("Reinstate in Jumping 2?");
  expect(back.body).toMatch(/won't be queued/);
  expect(back.action).toBe("Reinstate");
});

test("doneMessage reports what the server changed", () => {
  const all = withdrawAllRuns("Ann", ann)!;
  expect(doneMessage(all, 2)).toBe("Withdrew Ann from 2 runs.");
  expect(doneMessage(all, 1)).toBe("Withdrew Ann from 1 run.");
  expect(doneMessage(all, 0)).toBe("Ann was already withdrawn.");
  expect(doneMessage(withdrawRun("Ann", ann.runs[0]), 1)).toBe("Withdrew Ann from Agility 1.");
  expect(doneMessage(reinstateRun("Ann", 104, "Jumping 2"), 1)).toBe(
    "Reinstated Ann in Jumping 2.",
  );
  expect(doneMessage(reinstateRun("Ann", 104, "Jumping 2"), 0)).toBe("Ann wasn't withdrawn.");
});

test("apiError prefers the server's message", () => {
  const conflict = { response: { data: { error: "This run already has a result, so it can't be withdrawn." } } };
  expect(apiError(conflict, "fallback")).toBe(
    "This run already has a result, so it can't be withdrawn.",
  );
  expect(apiError(new Error("Network Error"), "fallback")).toBe("fallback");
  expect(apiError({ response: { data: "system error" } }, "fallback")).toBe("fallback");
  expect(apiError(undefined, "fallback")).toBe("fallback");
});
