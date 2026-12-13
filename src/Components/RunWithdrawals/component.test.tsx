import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { ConfirmRunChange, RunsDialog } from "./component";
import { reinstateRun, RingRuns } from "./runs";

// A factory, so jest never loads axios's ES module build.
jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));
const get = axios.get as jest.Mock;
const post = axios.post as jest.Mock;

const API = "https://api.easyagility.co.uk";

const runs = (over: Partial<RingRuns> = {}): RingRuns => ({
  entry_id: 100,
  class_id: 10,
  partnership: "Ann Smith and Rex",
  changed: 0,
  runs: [
    { entry_id: 100, class_id: 10, class_name: "Agility 1", withdrawn: false, queued: true, has_result: false },
    { entry_id: 101, class_id: 11, class_name: "Jumping 1", withdrawn: false, queued: false, has_result: true },
    { entry_id: 104, class_id: 13, class_name: "Jumping 2", withdrawn: true, queued: false, has_result: false },
    { entry_id: 102, class_id: 12, class_name: "Agility 2", withdrawn: false, queued: false, has_result: false },
  ],
  ...over,
});

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  (console.error as jest.Mock).mockRestore();
});

const openDialog = async () => {
  const notify = jest.fn();
  const onChanged = jest.fn();
  get.mockResolvedValue({ data: runs() });
  render(
    <RunsDialog
      showID={78}
      entry={{ id: 100, partnership: "Ann Smith and Rex" }}
      onClose={() => {}}
      onChanged={onChanged}
      notify={notify}
    />,
  );
  await screen.findByRole("listitem", { name: "Agility 1" });
  return { notify, onChanged };
};

test("lists the competitor's runs with the action each allows", async () => {
  await openDialog();
  expect(get).toHaveBeenCalledWith(`${API}/shows/78/entries/100/runs`);

  const row = (name: string) => within(screen.getByRole("listitem", { name }));
  expect(row("Agility 1").getByText("Queued")).toBeInTheDocument();
  expect(row("Agility 1").getByText("This class")).toBeInTheDocument();
  expect(row("Agility 1").getByRole("button", { name: /withdraw/i })).toBeInTheDocument();
  expect(row("Jumping 1").getByText("Has a result")).toBeInTheDocument();
  expect(row("Jumping 1").queryByRole("button")).toBeNull();
  expect(row("Jumping 2").getByRole("button", { name: /reinstate/i })).toBeInTheDocument();
  expect(row("Agility 2").getByText("To run")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /withdraw from 2 remaining runs/i }),
  ).toBeEnabled();
});

test("withdrawing one run asks first, then saves and reloads", async () => {
  const { notify, onChanged } = await openDialog();
  post.mockResolvedValue({ data: runs({ changed: 1 }) });

  userEvent.click(
    within(screen.getByRole("listitem", { name: "Agility 2" })).getByRole("button", {
      name: /withdraw/i,
    }),
  );
  const confirm = await screen.findByRole("alertdialog");
  expect(within(confirm).getByText("Withdraw from Agility 2?")).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();

  userEvent.click(within(confirm).getByRole("button", { name: "Withdraw" }));
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  expect(post).toHaveBeenCalledWith(`${API}/shows/78/entries/102/withdraw`, {
    all_runs: false,
  });
  expect(notify).toHaveBeenCalledWith("Withdrew Ann Smith and Rex from Agility 2.", "success");
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("cancelling the confirmation changes nothing", async () => {
  await openDialog();
  userEvent.click(screen.getByRole("button", { name: /withdraw from 2 remaining runs/i }));
  const confirm = await screen.findByRole("alertdialog");
  expect(within(confirm).getByText("Withdraw from 2 runs?")).toBeInTheDocument();
  userEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(post).not.toHaveBeenCalled();
});

test("withdraw all sends all_runs", async () => {
  const { notify } = await openDialog();
  post.mockResolvedValue({ data: runs({ changed: 2 }) });
  userEvent.click(screen.getByRole("button", { name: /withdraw from 2 remaining runs/i }));
  userEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Withdraw from 2 runs",
    }),
  );
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith("Withdrew Ann Smith and Rex from 2 runs.", "success"),
  );
  expect(post).toHaveBeenCalledWith(`${API}/shows/78/entries/100/withdraw`, {
    all_runs: true,
  });
});

test("a refusal from the server is shown, and nothing reloads", async () => {
  const { notify, onChanged } = await openDialog();
  post.mockRejectedValue({
    response: { status: 409, data: { error: "This run already has a result, so it can't be withdrawn." } },
  });
  userEvent.click(
    within(screen.getByRole("listitem", { name: "Agility 1" })).getByRole("button", {
      name: /withdraw/i,
    }),
  );
  userEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Withdraw" }),
  );
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith(
      "This run already has a result, so it can't be withdrawn.",
      "error",
    ),
  );
  expect(onChanged).not.toHaveBeenCalled();
});

test("a failed load offers to try again", async () => {
  get.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce({ data: runs() });
  render(
    <RunsDialog
      showID={78}
      entry={{ id: 100, partnership: "Ann Smith and Rex" }}
      onClose={() => {}}
      onChanged={() => {}}
      notify={() => {}}
    />,
  );
  userEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("listitem", { name: "Agility 1" })).toBeInTheDocument();
  expect(get).toHaveBeenCalledTimes(2);
});

test("ConfirmRunChange reinstates on its own, from a withdrawn card", async () => {
  const notify = jest.fn();
  const onDone = jest.fn();
  const onClose = jest.fn();
  post.mockResolvedValue({ data: runs({ changed: 1 }) });
  render(
    <ConfirmRunChange
      showID={78}
      change={reinstateRun("Ann Smith and Rex", 104, "Jumping 2")}
      onClose={onClose}
      onDone={onDone}
      notify={notify}
    />,
  );
  expect(screen.getByText("Reinstate in Jumping 2?")).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Reinstate" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(post).toHaveBeenCalledWith(`${API}/shows/78/entries/104/reinstate`, {
    all_runs: false,
  });
  expect(onDone).toHaveBeenCalled();
  expect(notify).toHaveBeenCalledWith("Reinstated Ann Smith and Rex in Jumping 2.", "success");
});
