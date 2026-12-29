import {
  API,
  attachRingSession,
  clearRingSession,
  endsSoon,
  formatSessionEnd,
  IDENTITY,
  isActive,
  loadRingSession,
  RING_MESSAGES,
  RING_SESSION_STORAGE,
  RingSession,
  RingSignInError,
  ringSessionHeaders,
  saveRingSession,
  signIn,
} from "./ringSession";

const SHOW = 78;
const NOW = Date.parse("2026-12-20T08:00:00Z");
const session = (over: Partial<RingSession> = {}): RingSession => ({
  token: "ring.token.sig",
  expiresAt: "2026-12-21T08:00:00Z",
  email: "manager@example.com",
  showId: SHOW,
  ...over,
});

const memoryStore = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

describe("storage", () => {
  test("saves, loads and clears a session", () => {
    const store = memoryStore();
    expect(loadRingSession(store)).toBeNull();
    saveRingSession(store, session());
    expect(loadRingSession(store)).toEqual(session());
    clearRingSession(store);
    expect(loadRingSession(store)).toBeNull();
  });

  test("anything malformed is signed out", () => {
    const store = memoryStore();
    for (const raw of [
      "not json",
      "null",
      JSON.stringify({ ...session(), token: "" }),
      JSON.stringify({ ...session(), expiresAt: "soon" }),
      JSON.stringify({ ...session(), showId: "78" }),
      JSON.stringify({ token: "x" }),
    ]) {
      store.data.set(RING_SESSION_STORAGE, raw);
      expect(loadRingSession(store)).toBeNull();
    }
  });

  test("storage that throws is signed out, and saving doesn't throw", () => {
    const broken = {
      getItem: () => {
        throw new Error("private mode");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("nope");
      },
    };
    expect(loadRingSession(broken)).toBeNull();
    expect(() => saveRingSession(broken, session())).not.toThrow();
    expect(() => clearRingSession(broken)).not.toThrow();
  });
});

test("a session is active for its show until it ends", () => {
  const end = Date.parse(session().expiresAt);
  expect(isActive(session(), SHOW, NOW)).toBe(true);
  expect(isActive(session(), SHOW, end - 1)).toBe(true);
  expect(isActive(session(), SHOW, end)).toBe(false);
  expect(isActive(session({ showId: 79 }), SHOW, NOW)).toBe(false);
  expect(isActive(null, SHOW, NOW)).toBe(false);
});

test("ends soon in its last 30 minutes", () => {
  const end = Date.parse(session().expiresAt);
  expect(endsSoon(session(), end - 31 * 60000)).toBe(false);
  expect(endsSoon(session(), end - 30 * 60000)).toBe(true);
});

test("headers carry the session only when there is one", () => {
  expect(ringSessionHeaders(session())).toEqual({ "X-Ring-Session": "ring.token.sig" });
  expect(ringSessionHeaders(null)).toEqual({});
});

test("the end time reads as a time, tomorrow, or a weekday", () => {
  const at = (h: number, dayOffset = 0) => new Date(2026, 11, 20 + dayOffset, h, 5).toISOString();
  const now = new Date(2026, 11, 20, 8, 0).getTime();
  expect(formatSessionEnd(at(14), now)).toBe("14:05");
  expect(formatSessionEnd(at(8, 1), now)).toBe("tomorrow 08:05");
  expect(formatSessionEnd(at(8, 2), now)).toMatch(/^Tue 08:05$/);
});

describe("signIn", () => {
  const reply = (data: any) => Promise.resolve({ data });
  const fail = (status?: number, data: any = {}) =>
    Promise.reject(status === undefined ? new Error("Network Error") : { response: { status, data } });
  const goodSession = {
    token: "ring.token.sig",
    expires_at: "2026-12-21T08:00:00Z",
    show_id: SHOW,
    email: "manager@example.com",
  };

  test("sends the password in a form body, then trades the hub token for a ring session", async () => {
    const post = jest
      .fn()
      .mockReturnValueOnce(reply({ access_token: "hub.token", expires_in: 100 }))
      .mockReturnValueOnce(reply(goodSession));

    const s = await signIn({ post }, "  manager@example.com ", "p&ss word=1", SHOW);

    expect(s).toEqual(session());
    expect(JSON.stringify(s)).not.toContain("hub.token");

    const [tokenURL, body, tokenConfig] = post.mock.calls[0];
    expect(tokenURL).toBe(`${IDENTITY}/token`);
    expect(tokenURL).not.toContain("p%26ss");
    expect(tokenURL).not.toContain("password");
    const form = new URLSearchParams(body);
    expect(form.get("password")).toBe("p&ss word=1");
    expect(form.get("username")).toBe("manager@example.com");
    expect(form.get("grant_type")).toBe("password");
    expect(tokenConfig.headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(tokenConfig.headers.Authorization).toMatch(/^Basic \S+$/);

    expect(post.mock.calls[1]).toEqual([
      `${API}/ring-session`,
      { show_id: SHOW },
      { headers: { Authorization: "Bearer hub.token" } },
    ]);
  });

  const failsWith = async (post: jest.Mock, message: string) => {
    const err = await signIn({ post }, "manager@example.com", "secret", SHOW).catch((e) => e);
    expect(err).toBeInstanceOf(RingSignInError);
    expect(err.message).toBe(message);
  };

  test("a wrong email or password", async () => {
    await failsWith(jest.fn(() => fail(401, { error: "invalid_grant" })), RING_MESSAGES.badPassword);
    await failsWith(jest.fn(() => fail(500, { error: "server_error" })), RING_MESSAGES.badPassword);
  });

  test("the sign-in service can't be reached", async () => {
    await failsWith(jest.fn(() => fail()), RING_MESSAGES.offline);
    await failsWith(jest.fn(() => fail(504)), RING_MESSAGES.offline);
  });

  const afterHubSignIn = (second: () => Promise<any>) =>
    jest.fn().mockReturnValueOnce(reply({ access_token: "hub.token" })).mockImplementationOnce(second);

  test("not a manager of this show", async () => {
    await failsWith(
      afterHubSignIn(() => fail(403, { error: "no", code: "ring_session" })),
      RING_MESSAGES.notManager("manager@example.com"),
    );
  });

  test("ring sign-in isn't set up", async () => {
    await failsWith(afterHubSignIn(() => fail(503, { code: "ring_session" })), RING_MESSAGES.signInOff);
  });

  test("the backend can't be reached, or answers oddly", async () => {
    await failsWith(afterHubSignIn(() => fail()), RING_MESSAGES.offline);
    await failsWith(afterHubSignIn(() => fail(500)), RING_MESSAGES.failed);
    await failsWith(afterHubSignIn(() => reply({ ...goodSession, show_id: 79 })), RING_MESSAGES.failed);
    await failsWith(afterHubSignIn(() => reply({ ...goodSession, token: "" })), RING_MESSAGES.failed);
    await failsWith(jest.fn(() => reply({})), RING_MESSAGES.failed);
  });
});

describe("attachRingSession", () => {
  const fakeAxios = () => {
    const handlers: any = {};
    const ejected: string[] = [];
    return {
      handlers,
      ejected,
      interceptors: {
        request: {
          use: (f: any) => {
            handlers.request = f;
            return 1;
          },
          eject: () => void ejected.push("request"),
        },
        response: {
          use: (_: any, r: any) => {
            handlers.rejected = r;
            return 2;
          },
          eject: () => void ejected.push("response"),
        },
      },
    };
  };

  test("adds the session to ring requests only", () => {
    const http = fakeAxios();
    let current: RingSession | null = session();
    attachRingSession(http, () => current, jest.fn());

    const send = (url: string, headers: any = {}) => http.handlers.request({ url, headers });
    expect(send(`${API}/entries/1/results`).headers).toEqual({ "X-Ring-Session": "ring.token.sig" });
    expect(send(`${API}/ring-session`).headers).toEqual({});
    expect(send(`${IDENTITY}/token`).headers).toEqual({});
    expect(send("https://api.easyagility.co.uk.evil.example/x").headers).toEqual({});

    const set = jest.fn();
    send(`${API}/shows/78`, { set });
    expect(set).toHaveBeenCalledWith("X-Ring-Session", "ring.token.sig");

    current = null;
    expect(send(`${API}/entries/1/results`).headers).toEqual({});
  });

  test("a refused session ends it, and the error still reaches the caller", async () => {
    const http = fakeAxios();
    const onEnded = jest.fn();
    const undo = attachRingSession(http, () => session(), onEnded);
    const refuse = (url: string, status: number, data: any) =>
      http.handlers.rejected({ config: { url }, response: { status, data } }).catch((e: any) => e);

    const err = await refuse(`${API}/entries/1/results`, 401, { code: "ring_session" });
    expect(err.response.status).toBe(401);
    expect(onEnded).toHaveBeenLastCalledWith(RING_MESSAGES.refused);

    await refuse(`${API}/entries/1/results`, 503, { code: "ring_session" });
    expect(onEnded).toHaveBeenLastCalledWith(RING_MESSAGES.signInOff);

    onEnded.mockClear();
    await refuse(`${API}/entries/1/results`, 401, { error: "other" });
    await refuse(`${API}/entries/1/results`, 403, { code: "ring_session" });
    await refuse(`${API}/ring-session`, 401, { code: "ring_session" });
    await refuse(`${API}/entries/1/results`, 500, {});
    expect(onEnded).not.toHaveBeenCalled();

    undo();
    expect(http.ejected).toEqual(["request", "response"]);
  });

  test("does nothing with a mocked axios that has no interceptors", () => {
    expect(() => attachRingSession({}, () => session(), jest.fn())()).not.toThrow();
  });
});
