// Firebase Cloud Messaging on the web: the permission, the token of this browser,
// and the messages of the service worker (public/firebase-messaging-sw.js).
// Firebase is loaded only when it is used, so the first page does not get bigger.
import { deleteDeviceToken, saveDeviceToken } from "../api/deviceTokens";
import { LANGUAGE } from "../i18n/i18n";

const CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const SAVED_TOKEN_KEY = "quasario-push-token";
const DISMISSED_KEY = "quasario-push-dismissed";

export const PUSH_EVENT = "quasario:push";

// The .env.local has the keys, and this browser can show push notifications.
export function pushSupported() {
  return Boolean(
    CONFIG.apiKey &&
      CONFIG.projectId &&
      CONFIG.messagingSenderId &&
      CONFIG.appId &&
      VAPID_KEY &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window,
  );
}

export function pushPermission() {
  return pushSupported() ? Notification.permission : "denied";
}

export function pushDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissPush() {
  try {
    localStorage.setItem(DISMISSED_KEY, "1");
  } catch {
    // private window: the card shows again next time
  }
}

let messagingPromise = null;

async function messaging() {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      const [{ initializeApp, getApps }, firebaseMessaging] = await Promise.all([
        import("firebase/app"),
        import("firebase/messaging"),
      ]);
      const app = getApps()[0] ?? initializeApp(CONFIG);
      return { ...firebaseMessaging, instance: firebaseMessaging.getMessaging(app) };
    })();
  }
  return messagingPromise;
}

async function workerRegistration() {
  await navigator.serviceWorker.register("/firebase-messaging-sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

// Gets the token of this browser and saves it on the account.
// ask = true opens the browser question (only after a click of the person).
export async function enablePush({ ask = false } = {}) {
  if (!pushSupported()) return false;
  let permission = Notification.permission;
  if (permission === "default" && ask) {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") return false;

  const { getToken, instance } = await messaging();
  const token = await getToken(instance, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: await workerRegistration(),
  });
  if (!token) return false;

  await saveDeviceToken(token, LANGUAGE);
  try {
    localStorage.setItem(SAVED_TOKEN_KEY, token);
  } catch {
    // nothing to do
  }
  return true;
}

// Before sign out: the account stops sending to this browser.
export async function disablePush() {
  let token = null;
  try {
    token = localStorage.getItem(SAVED_TOKEN_KEY);
    localStorage.removeItem(SAVED_TOKEN_KEY);
  } catch {
    // nothing to do
  }
  if (!token) return;

  try {
    await deleteDeviceToken(token);
  } catch {
    // the server could not be reached: it deletes the token when Firebase refuses it
  }
  try {
    const { deleteToken, instance } = await messaging();
    await deleteToken(instance);
  } catch {
    // nothing to do
  }
}

// The service worker tells the open page: a push came (refresh the bell)
// or a notification was clicked (open its page inside the app).
export function listenToPushWorker(openLink) {
  if (!("serviceWorker" in navigator)) return () => {};
  function onMessage(event) {
    const message = event.data ?? {};
    if (message.type === "quasario-push") {
      window.dispatchEvent(new CustomEvent(PUSH_EVENT, { detail: message.data }));
    } else if (message.type === "quasario-open" && message.link) {
      openLink(message.link);
    }
  }
  navigator.serviceWorker.addEventListener("message", onMessage);
  return () => navigator.serviceWorker.removeEventListener("message", onMessage);
}
