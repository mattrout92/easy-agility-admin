// Ring sessions. One of the show's managers signs in on a ring device; the
// sign-in lasts 24 hours. The password goes to Easy Agility's sign-in service
// once, in a form body (never in a URL), and is not kept. The hub token that
// comes back is traded straight away for a ring session (POST /ring-session),
// which is tied to this show, and is not kept either. Only the ring session is
// saved, in this device's localStorage, and sent as the X-Ring-Session header
// with every ring request. Ring actions are refused without it, and the lists
// carry handlers' photos and ring notes only with it.

export const API = "https://api.easyagility.co.uk";
export const IDENTITY = "https://identity.easyagility.co.uk";

// The hub's client credentials, the same as Easy Agility Hub's own sign-in.
// They are public: they ship in the hub's browser code.
const HUB_CLIENT_AUTH = "Basic Mzc1OTozNzQ4MjEwMjM=";

export const RING_SESSION_STORAGE = "ea.ringSession";
export const RING_SESSION_HEADER = "X-Ring-Session";
/** A banner offers a fresh sign-in for the session's last 30 minutes. */
export const RENEW_WINDOW_MS = 30 * 60 * 1000;

export const RING_MESSAGES = {
  badPassword: "Email or password not recognised.",
  notManager: (email: string) =>
    `${email} isn't a manager of this show. Ask the show organiser to add you.`,
  signInOff: "Ring sign-in isn't set up yet.",
  offline: "Couldn't reach Easy Agility. Check the connection and try again.",
  failed: "Couldn't sign in. Please try again.",
  expired: "Your sign-in ended after 24 hours. Sign in again to carry on.",
  refused:
    "Your sign-in has ended, so your last change wasn't saved. Sign in, then try again.",
  notAccepted: "This device's sign-in is no longer accepted. Sign in again.",
};

export type RingSession = {
  token: string;
  /** ISO time the session ends. */
  expiresAt: string;
  email: string;
  showId: number;
};

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The saved session, or null (also when storage can't be read). */
export const loadRingSession = (storage: Store): RingSession | null => {
  try {
    const raw = storage.getItem(RING_SESSION_STORAGE);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (
      typeof s?.token === "string" &&
      s.token !== "" &&
      typeof s.expiresAt === "string" &&
      !Number.isNaN(Date.parse(s.expiresAt)) &&
      typeof s.email === "string" &&
      typeof s.showId === "number"
    ) {
      return { token: s.token, expiresAt: s.expiresAt, email: s.email, showId: s.showId };
    }
  } catch {
    // Unreadable: signed out.
  }
  return null;
};

export const saveRingSession = (storage: Store, session: RingSession) => {
  try {
    storage.setItem(RING_SESSION_STORAGE, JSON.stringify(session));
  } catch {
    // Not saved: it still works until the page reloads.
  }
};

export const clearRingSession = (storage: Store) => {
  try {
    storage.removeItem(RING_SESSION_STORAGE);
  } catch {
    // Nothing saved to clear.
  }
};

/** Whether session is for showId and hasn't ended at now (ms). */
export const isActive = (
  session: RingSession | null,
  showId: number,
  now: number,
): session is RingSession =>
  !!session && session.showId === showId && Date.parse(session.expiresAt) > now;

/** Whether the session is in its last 30 minutes. */
export const endsSoon = (session: RingSession, now: number) =>
  Date.parse(session.expiresAt) - now <= RENEW_WINDOW_MS;

export const ringSessionHeaders = (session: RingSession | null): Record<string, string> =>
  session ? { [RING_SESSION_HEADER]: session.token } : {};

/** When a session ends: "14:05", "tomorrow 08:15", or "Sat 08:15". */
export const formatSessionEnd = (expiresAt: string, now: number): string => {
  const end = new Date(expiresAt);
  const time = end.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = new Date(now);
  const days = Math.round((day(end) - day(today)) / 86400000);
  if (days === 0) return time;
  if (days === 1) return `tomorrow ${time}`;
  return `${end.toLocaleDateString("en-GB", { weekday: "short" })} ${time}`;
};

/** A sign-in refusal, with a message to show as it is. */
export class RingSignInError extends Error {}

type Response = { data?: any };
type HttpError = { response?: { status?: number; data?: any } };
type Poster = { post: (url: string, data?: any, config?: any) => Promise<Response> };

const statusOf = (err: unknown) => (err as HttpError)?.response?.status;

/**
 * Signs email in to run showId's rings. Throws a RingSignInError whose message
 * says what went wrong.
 */
export async function signIn(
  http: Poster,
  email: string,
  password: string,
  showId: number,
): Promise<RingSession> {
  const username = email.trim();

  let hubToken: unknown;
  try {
    const form = new URLSearchParams({ grant_type: "password", scope: "all", username, password });
    const res = await http.post(`${IDENTITY}/token`, form.toString(), {
      headers: {
        Authorization: HUB_CLIENT_AUTH,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });
    hubToken = res.data?.access_token;
  } catch (err) {
    // The sign-in service answers a wrong email or password with an error of
    // its own; no answer, or a gateway error, means it couldn't be reached.
    const status = statusOf(err);
    throw new RingSignInError(
      status !== undefined && status < 502 ? RING_MESSAGES.badPassword : RING_MESSAGES.offline,
    );
  }
  if (typeof hubToken !== "string" || hubToken === "") {
    throw new RingSignInError(RING_MESSAGES.failed);
  }

  let data: any;
  try {
    data = (
      await http.post(
        `${API}/ring-session`,
        { show_id: showId },
        { headers: { Authorization: `Bearer ${hubToken}` } },
      )
    ).data;
  } catch (err) {
    const status = statusOf(err);
    if (status === 403) throw new RingSignInError(RING_MESSAGES.notManager(username));
    if (status === 503) throw new RingSignInError(RING_MESSAGES.signInOff);
    if (status === undefined || status >= 502) throw new RingSignInError(RING_MESSAGES.offline);
    throw new RingSignInError(RING_MESSAGES.failed);
  }
  if (
    typeof data?.token !== "string" ||
    data.token === "" ||
    data.show_id !== showId ||
    typeof data.expires_at !== "string" ||
    Number.isNaN(Date.parse(data.expires_at))
  ) {
    throw new RingSignInError(RING_MESSAGES.failed);
  }
  return {
    token: data.token,
    expiresAt: data.expires_at,
    email: typeof data.email === "string" && data.email ? data.email : username,
    showId,
  };
}

type Interceptors = {
  interceptors?: {
    request: { use: (onFulfilled: (config: any) => any) => number; eject: (id: number) => void };
    response: {
      use: (onFulfilled: (res: any) => any, onRejected: (err: any) => any) => number;
      eject: (id: number) => void;
    };
  };
};

const isRingRequest = (url?: string) =>
  !!url && url.startsWith(`${API}/`) && !url.startsWith(`${API}/ring-session`);

/**
 * Sends the current session with every ring request, and calls onEnded with
 * a message when the server refuses it. Returns a function that undoes both.
 */
export function attachRingSession(
  http: Interceptors,
  current: () => RingSession | null,
  onEnded: (message: string) => void,
): () => void {
  const interceptors = http.interceptors;
  if (!interceptors) return () => {};
  const request = interceptors.request.use((config) => {
    const session = current();
    if (session && isRingRequest(config?.url)) {
      if (typeof config.headers?.set === "function") {
        config.headers.set(RING_SESSION_HEADER, session.token);
      } else {
        config.headers = { ...(config.headers || {}), ...ringSessionHeaders(session) };
      }
    }
    return config;
  });
  const response = interceptors.response.use(
    (res) => res,
    (err) => {
      const status = err?.response?.status;
      if (isRingRequest(err?.config?.url) && err?.response?.data?.code === "ring_session") {
        if (status === 401) onEnded(RING_MESSAGES.refused);
        else if (status === 503) onEnded(RING_MESSAGES.signInOff);
      }
      return Promise.reject(err);
    },
  );
  return () => {
    interceptors.request.eject(request);
    interceptors.response.eject(response);
  };
}
