import React from "react";
import { render, screen } from "@testing-library/react";
import { HandlerNote, HandlerNoteChip } from "./component";

test("the note is shown as text, never as HTML", () => {
  render(<HandlerNote note={"  <b>Hard of hearing</b>\nPlease wave  "} />);
  expect(screen.getByText("Note from the handler")).toBeInTheDocument();
  // The markup is shown as typed: one text node, no bold element.
  expect(screen.getByText(/^<b>Hard of hearing<\/b>\s+Please wave$/)).toBeInTheDocument();
  expect(screen.queryByText("Hard of hearing")).toBeNull();
});

test("nothing for a blank note", () => {
  for (const note of [undefined, null, "", "   \n "]) {
    const { container, unmount } = render(
      <>
        <HandlerNote note={note} />
        <HandlerNoteChip note={note} />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
    unmount();
  }
});

test("the chip carries the note for a hover", () => {
  render(<HandlerNoteChip note=" Please wave " />);
  expect(screen.getByTitle("Please wave")).toHaveTextContent("Handler note");
});
