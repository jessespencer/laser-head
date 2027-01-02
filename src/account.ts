import type { SavedPilot } from "./saved-pilot";
import type { AuthClient } from "@supabase/auth-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const accountsEnabled = !!(url && key);
export let accountId = "";
export let email = "";
export let auth: InstanceType<typeof AuthClient> | undefined;

export type SignInIntent = { kind: "pilot"; pilot: SavedPilot; name: string } | { kind: "progress" } | { kind: "home" } | { kind: "world" };
const pendingKey = "laserhead.signIn";

export async function signIn(intent: SignInIntent) {
  if (!auth) throw new Error("Sign-in unavailable. Reload and try again.");
  // Carry only the finished pixel sprite through the redirect in this tab.
  sessionStorage.setItem(pendingKey, JSON.stringify(intent));
  try {
    const { error } = await auth.signInWithOAuth({ provider: "google",
      options: { redirectTo: location.origin + location.pathname } });
    if (error) throw error;
  } catch (error) {
    sessionStorage.removeItem(pendingKey);
    throw error;
  }
}

// Session refresh can stall before fetch even starts. Share one deadline
// across the auth waits and the request, including the response body.
function withinDeadline<T>(signal: AbortSignal, task: Promise<T>): Promise<T> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timeout = () => reject(signal.reason);
    signal.addEventListener("abort", timeout, { once: true });
    task.then(resolve, reject).finally(() => signal.removeEventListener("abort", timeout));
  });
}

export async function initAuth() {
  if (!accountsEnabled) return;
  const signal = AbortSignal.timeout(9500);
  const { AuthClient } = await withinDeadline(signal, import("@supabase/auth-js"));
  auth = new AuthClient({
    url: url + "/auth/v1", headers: { apikey: key },
    storageKey: "laserhead.auth", flowType: "pkce", detectSessionInUrl: false,
  });
  const params = new URLSearchParams(location.search);
  let intent: SignInIntent | undefined;
  const pending = sessionStorage.getItem(pendingKey);
  sessionStorage.removeItem(pendingKey);
  if (params.has("code") || params.has("error")) {
    if (pending) intent = JSON.parse(pending);
    history.replaceState(null, "", location.pathname + (intent?.kind === "world" ? "#world" : "#profile"));
    const code = params.get("code");
    if (!code || (await withinDeadline(signal, auth.exchangeCodeForSession(code))).error) throw new Error("Sign-in failed");
  }
  const { data } = await withinDeadline(signal, auth.getSession());
  accountId = data.session?.user.id ?? "";
  email = data.session?.user.email ?? "";
  auth.onAuthStateChange((event, session) => {
    if ((event === "SIGNED_OUT" || event === "SIGNED_IN") && (session?.user.id ?? "") !== accountId) location.reload();
  });
  return intent;
}

const origin = import.meta.env.DEV ? "/laser-head/api" : "https://laser-scores.jessespencer.dev";

export async function api(path: string, body?: object) {
  const signal = AbortSignal.timeout(9500);
  const headers = new Headers();
  if (body) headers.set("Content-Type", "application/json");
  if (accountId) {
    const session = (await withinDeadline(signal, auth!.getSession())).data.session;
    if (!session || session.user.id !== accountId) throw new Error("Sign in again to continue.");
    headers.set("Authorization", "Bearer " + session.access_token);
  }
  const response = await fetch(origin + path, {
    headers,
    credentials: "include",
    cache: "no-store",
    signal,
    ...(body && {
      method: "POST",
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    if (path === "/profile" && response.status >= 500) throw new Error("Profile unavailable. Try again later.");
    if (response.status === 429) throw new Error("Too many attempts. Try again in a minute.");
    if (path === "/link" && response.status === 404) throw new Error("No guest leaderboard entry found in this browser.");
    if (accountId && response.status === 401) throw new Error("Sign in again to continue.");
    if (response.status === 401) throw new Error("Enable cookies to manage your leaderboard entry.");
    if (path === "/restore" && response.status === 404) throw new Error("That recovery code is invalid or has already been used.");
    if (path === "/restore" && response.status === 409) {
      // A merge needs explicit confirmation of the exact entries; hand that
      // prompt back to the caller instead of treating it as a failure.
      const data = await response.json().catch(() => null);
      if (data?.error === "merge_required") return data;
      throw new Error("Your entry changed just now. Try restoring again.");
    }
    throw new Error("The leaderboard is unavailable. You can still play.");
  }
  return response.json();
}
