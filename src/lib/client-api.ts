"use client";

const STORAGE_KEY = "linkguard_session_token";
let memoryToken: string | null = null;

export function getSessionToken(): string | null {
  if (memoryToken) return memoryToken;
  if (typeof window === "undefined") return null;

  try {
    const fromSession = window.sessionStorage.getItem(STORAGE_KEY);
    if (fromSession) {
      memoryToken = fromSession;
      return fromSession;
    }
  } catch {
    // sessionStorage unavailable in restricted sandbox iframe
  }

  try {
    const fromLocal = window.localStorage.getItem(STORAGE_KEY);
    if (fromLocal) {
      memoryToken = fromLocal;
      return fromLocal;
    }
  } catch {
    // localStorage unavailable in restricted sandbox iframe
  }

  return null;
}

export function setSessionToken(token: string | null): void {
  memoryToken = token;
  if (typeof window === "undefined") return;

  try {
    if (token) {
      window.sessionStorage.setItem(STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }

  try {
    if (token) {
      window.localStorage.setItem(STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

export function clearSessionToken(): void {
  setSessionToken(null);
}

export async function apiFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers ?? {});
  const token = getSessionToken();

  if (token && !headers.has("x-linkguard-session")) {
    headers.set("x-linkguard-session", token);
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: "same-origin",
  });
}

export async function safeJson<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
