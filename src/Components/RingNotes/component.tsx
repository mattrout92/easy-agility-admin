import React from "react";
import { Alert, AlertTitle, Chip, SxProps, Theme, Typography } from "@mui/material";
import { InfoOutlined } from "@mui/icons-material";

const hasText = (note?: string | null): note is string => !!note && note.trim() !== "";

/**
 * A handler's note for the ring team, e.g. "I'm hard of hearing, please
 * wave". Shown as plain text, never as HTML. Nothing for a blank note.
 */
export function HandlerNote({ note, sx }: { note?: string | null; sx?: SxProps<Theme> }) {
  if (!hasText(note)) return null;
  return (
    <Alert severity="info" sx={sx}>
      <AlertTitle sx={{ fontWeight: 700 }}>Note from the handler</AlertTitle>
      <Typography
        variant="body1"
        component="div"
        sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
      >
        {note.trim()}
      </Typography>
    </Alert>
  );
}

/** A queue card's sign that its handler has a note. */
export function HandlerNoteChip({ note }: { note?: string | null }) {
  if (!hasText(note)) return null;
  return (
    <Chip
      label="Handler note"
      color="info"
      size="small"
      icon={<InfoOutlined />}
      title={note.trim()}
      sx={{ fontWeight: "bold" }}
    />
  );
}
