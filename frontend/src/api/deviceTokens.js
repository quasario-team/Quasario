import { api } from "./client";

// Firebase push: this browser's FCM token is saved on the account (or removed).

export async function saveDeviceToken(token, locale) {
  await api.put("/me/device-token", { token, platform: "web", locale });
}

export async function deleteDeviceToken(token) {
  await api.delete("/me/device-token", { data: { token } });
}
