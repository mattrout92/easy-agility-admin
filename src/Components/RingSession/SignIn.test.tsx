import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignIn } from "./SignIn";
import { RING_MESSAGES, RingSession, RingSignInError } from "./ringSession";

const session: RingSession = {
  token: "ring.token.sig",
  expiresAt: "2026-12-21T08:00:00Z",
  email: "manager@example.com",
  showId: 78,
};

// Submitting starts a sign-in that settles a moment later: let it settle
// inside act.
const submitWith = async (submit: () => void) => {
  await act(async () => {
    submit();
  });
};

const setup = (props: Partial<React.ComponentProps<typeof SignIn>> = {}) => {
  const signIn = jest.fn(() => Promise.resolve(session));
  const onSignedIn = jest.fn();
  render(<SignIn signIn={signIn} onSignedIn={onSignedIn} showName="Phoenix Winter Show" {...props} />);
  const email = screen.getByLabelText("Email", { selector: "input" });
  const password = screen.getByLabelText("Password", { selector: "input" });
  const button = screen.getByRole("button", { name: "Sign in" });
  return { signIn: (props.signIn as jest.Mock) ?? signIn, onSignedIn, email, password, button };
};

test("signs in with the email trimmed, and clears the password", async () => {
  const { signIn, onSignedIn, email, password, button } = setup();
  expect(screen.getByText("Sign in to run the ring")).toBeInTheDocument();
  expect(screen.getByText(/Sign-in lasts 24 hours on this device/)).toBeInTheDocument();
  expect(password).toHaveAttribute("type", "password");
  expect(button).toBeDisabled();

  await userEvent.type(email, "  manager@example.com ");
  expect(button).toBeDisabled();
  await submitWith(() => userEvent.type(password, "secret{enter}"));

  await waitFor(() => expect(onSignedIn).toHaveBeenCalledWith(session));
  expect(signIn).toHaveBeenCalledWith("manager@example.com", "secret");
  expect(password).toHaveValue("");
});

test("shows the refusal, and the password is cleared to type again", async () => {
  const signIn = jest.fn(() =>
    Promise.reject(new RingSignInError(RING_MESSAGES.notManager("someone@example.com"))),
  );
  const { onSignedIn, email, password, button } = setup({ signIn });
  await userEvent.type(email, "someone@example.com");
  await userEvent.type(password, "secret");
  await submitWith(() => userEvent.click(button));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "someone@example.com isn't a manager of this show. Ask the show organiser to add you.",
  );
  expect(password).toHaveValue("");
  expect(email).toHaveValue("someone@example.com");
  expect(onSignedIn).not.toHaveBeenCalled();
});

test("an unexpected failure reads as a connection problem", async () => {
  const signIn = jest.fn(() => Promise.reject(new Error("boom")));
  const { email, password, button } = setup({ signIn });
  await userEvent.type(email, "a@example.com");
  await userEvent.type(password, "x");
  await submitWith(() => userEvent.click(button));
  expect(await screen.findByRole("alert")).toHaveTextContent(RING_MESSAGES.offline);
});

test("says why it's showing, and offers the last email", () => {
  const { email } = setup({ reason: RING_MESSAGES.expired, defaultEmail: "manager@example.com" });
  expect(screen.getByText(RING_MESSAGES.expired)).toBeInTheDocument();
  expect(email).toHaveValue("manager@example.com");
  expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
});

test("signing in again early can be cancelled", async () => {
  const onCancel = jest.fn();
  setup({ onCancel });
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalled();
});
