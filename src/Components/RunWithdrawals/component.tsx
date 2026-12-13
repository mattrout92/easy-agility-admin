import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Modal,
  Typography,
} from "@mui/material";
import { PersonRemove, Undo } from "@mui/icons-material";
import axios from "axios";
import { colors, radius } from "../../theme/tokens";
import { modalStyle } from "../../theme/modal";
import {
  apiError,
  confirmCopy,
  doneMessage,
  reinstateRun,
  RingRun,
  RingRuns,
  RunChange,
  runStatus,
  withdrawAllRuns,
  withdrawableRuns,
  withdrawRun,
} from "./runs";

const API = "https://api.easyagility.co.uk";

export type Notify = (message: string, severity: "success" | "error") => void;

export const fetchRuns = async (showID: number, entryId: number) =>
  (await axios.get<RingRuns>(`${API}/shows/${showID}/entries/${entryId}/runs`))
    .data;

export const saveRunChange = async (showID: number, change: RunChange) =>
  (
    await axios.post<RingRuns>(
      `${API}/shows/${showID}/entries/${change.entryId}/${
        change.withdraw ? "withdraw" : "reinstate"
      }`,
      { all_runs: change.allRuns },
    )
  ).data;

/** Asks the admin to confirm a withdraw or reinstate, then makes it. */
export function ConfirmRunChange({
  showID,
  change,
  onClose,
  onDone,
  notify,
}: {
  showID: number;
  change: RunChange | null;
  onClose: () => void;
  onDone: (runs: RingRuns) => void;
  notify: Notify;
}) {
  const [busy, setBusy] = useState(false);
  if (!change) return null;

  const copy = confirmCopy(change);
  const confirm = async () => {
    setBusy(true);
    try {
      const runs = await saveRunChange(showID, change);
      notify(doneMessage(change, runs.changed), "success");
      onDone(runs);
    } catch (err) {
      console.error("Error changing runs:", err);
      notify(
        apiError(
          err,
          change.withdraw
            ? "The withdrawal wasn't saved. Check the connection and try again."
            : "The run wasn't reinstated. Check the connection and try again.",
        ),
        "error",
      );
    }
    setBusy(false);
    onClose();
  };

  return (
    <Modal open onClose={busy ? undefined : onClose}>
      <Box sx={modalStyle} role="alertdialog" aria-labelledby="run-change-title">
        <Typography id="run-change-title" variant="h6" component="h2" mb={2}>
          {copy.title}
        </Typography>
        <Typography mb={3}>{copy.body}</Typography>
        <Box display="flex" gap={2}>
          <Button
            onClick={onClose}
            disabled={busy}
            variant="outlined"
            color="primary"
            fullWidth
          >
            Cancel
          </Button>
          <Button
            onClick={confirm}
            disabled={busy}
            variant="contained"
            color={change.withdraw ? "error" : "primary"}
            fullWidth
          >
            {busy ? <CircularProgress size={22} color="inherit" /> : copy.action}
          </Button>
        </Box>
      </Box>
    </Modal>
  );
}

const statusChip = (run: RingRun) => {
  switch (runStatus(run)) {
    case "result":
      return <Chip label="Has a result" color="success" size="small" variant="outlined" />;
    case "withdrawn":
      return <Chip label="Withdrawn" color="warning" size="small" />;
    case "queued":
      return <Chip label="Queued" color="primary" size="small" />;
    default:
      return <Chip label="To run" size="small" variant="outlined" />;
  }
};

/**
 * A competitor's runs at the show, each with Withdraw or Reinstate, and
 * Withdraw from all remaining runs. Every change is confirmed first.
 */
export function RunsDialog({
  showID,
  entry,
  onClose,
  onChanged,
  notify,
}: {
  showID: number;
  entry: { id: number; partnership?: string } | null;
  onClose: () => void;
  /** After a change, for the caller to reload its own lists. */
  onChanged: () => void;
  notify: Notify;
}) {
  const [runs, setRuns] = useState<RingRuns | null>(null);
  const [error, setError] = useState("");
  const [change, setChange] = useState<RunChange | null>(null);

  const entryId = entry?.id;
  const load = useCallback(async () => {
    if (!entryId) return;
    setError("");
    try {
      setRuns(await fetchRuns(showID, entryId));
    } catch (err) {
      console.error("Error loading runs:", err);
      setError(
        apiError(err, "The runs didn't load. Check the connection and try again."),
      );
    }
  }, [showID, entryId]);

  useEffect(() => {
    setRuns(null);
    setChange(null);
    load();
  }, [load]);

  if (!entry) return null;

  const who = entry.partnership || runs?.partnership || `Entry #${entry.id}`;
  const all = runs ? withdrawAllRuns(who, runs) : null;
  const remaining = runs ? withdrawableRuns(runs.runs).length : 0;

  return (
    <>
      <Modal open onClose={onClose}>
        <Box sx={modalStyle} role="dialog" aria-labelledby="runs-title">
          <Typography id="runs-title" variant="h6" component="h2" mb={0.5}>
            Runs at this show
          </Typography>
          <Typography
            variant="h5"
            fontWeight="bold"
            color="primary"
            mb={2}
            sx={{ overflowWrap: "anywhere" }}
          >
            {who}
          </Typography>

          {error ? (
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              action={
                <Button color="inherit" size="small" onClick={load}>
                  Try again
                </Button>
              }
            >
              {error}
            </Alert>
          ) : !runs ? (
            <Box display="flex" justifyContent="center" py={3}>
              <CircularProgress aria-label="Loading runs" />
            </Box>
          ) : (
            <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mb: 2 }}>
              {runs.runs.map((run) => (
                <Box
                  component="li"
                  key={run.class_id}
                  aria-label={run.class_name}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexWrap: "wrap",
                    p: 1.5,
                    mb: 1,
                    borderRadius: `${radius.md}px`,
                    border: `1px solid ${
                      run.class_id === runs.class_id ? colors.navy : colors.border
                    }`,
                    bgcolor: colors.white,
                  }}
                >
                  <Box flex={1} minWidth={120}>
                    <Typography fontWeight="bold" color="text.primary">
                      {run.class_name}
                    </Typography>
                    {run.class_id === runs.class_id && (
                      <Typography variant="body2" color="text.secondary">
                        This class
                      </Typography>
                    )}
                  </Box>
                  {statusChip(run)}
                  {run.withdrawn ? (
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      startIcon={<Undo />}
                      onClick={() =>
                        setChange(reinstateRun(who, run.entry_id, run.class_name))
                      }
                      sx={{ minHeight: 40 }}
                    >
                      Reinstate
                    </Button>
                  ) : !run.has_result ? (
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      startIcon={<PersonRemove />}
                      onClick={() => setChange(withdrawRun(who, run))}
                      sx={{ minHeight: 40 }}
                    >
                      Withdraw
                    </Button>
                  ) : null}
                </Box>
              ))}
            </Box>
          )}

          <Typography variant="body2" color="text.secondary" mb={2}>
            A withdrawn dog isn't called or scored and gets no league points. No
            refund is made.
          </Typography>

          <Box display="flex" flexDirection="column" gap={1.5}>
            <Button
              variant="contained"
              color="error"
              disabled={!all}
              onClick={() => all && setChange(all)}
              startIcon={<PersonRemove />}
              sx={{ minHeight: 48 }}
            >
              {remaining === 0
                ? "No runs left to withdraw"
                : `Withdraw from ${remaining} remaining run${remaining === 1 ? "" : "s"}`}
            </Button>
            <Button variant="outlined" color="primary" onClick={onClose}>
              Close
            </Button>
          </Box>
        </Box>
      </Modal>

      <ConfirmRunChange
        showID={showID}
        change={change}
        onClose={() => setChange(null)}
        onDone={(updated) => {
          setRuns(updated);
          onChanged();
        }}
        notify={notify}
      />
    </>
  );
}
