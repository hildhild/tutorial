const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

type Tokens = { accessToken: string; refreshToken: string };

export const auth = {
  get(): Tokens | null {
    const raw = localStorage.getItem("tokens");
    return raw ? JSON.parse(raw) : null;
  },
  set(tokens: Tokens | null) {
    if (tokens) localStorage.setItem("tokens", JSON.stringify(tokens));
    else localStorage.removeItem("tokens");
    window.dispatchEvent(new Event("auth-change"));
  },
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let refreshing: Promise<boolean> | null = null;

function refreshTokens() {
  refreshing ??= (async () => {
    const tokens = auth.get();
    if (!tokens) return false;
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    });
    if (!res.ok) {
      auth.set(null);
      return false;
    }
    auth.set(await res.json());
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const send = () => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = auth.get()?.accessToken;
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };

  let res = await send();
  if (res.status === 401 && auth.get() && (await refreshTokens())) {
    res = await send();
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? res.statusText);
  return data as T;
}

export async function login(email: string, password: string) {
  auth.set(await api<Tokens>("POST", "/auth/login", { email, password }));
}

export async function logout() {
  const tokens = auth.get();
  if (tokens) await api("POST", "/auth/logout", { refreshToken: tokens.refreshToken }).catch(() => {});
  auth.set(null);
}

export function listenEvents(onEvent: (type: string, data: unknown) => void) {
  const controller = new AbortController();

  async function connect() {
    while (!controller.signal.aborted) {
      try {
        const res = await fetch(`${BASE}/events`, {
          headers: { Authorization: `Bearer ${auth.get()?.accessToken}` },
          signal: controller.signal,
        });
        if (res.status === 401) {
          if (!(await refreshTokens())) return;
          continue;
        }

        const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop()!;
          for (const block of blocks) {
            const type = block.match(/^event: (.*)$/m)?.[1];
            const data = block.match(/^data: (.*)$/m)?.[1];
            if (type && data) onEvent(type, JSON.parse(data));
          }
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  connect();
  return () => controller.abort();
}
