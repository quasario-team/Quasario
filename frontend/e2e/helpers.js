import { expect } from "@playwright/test";

export const DEMO_PASSWORD = "demo12345";
// The admin of the demo data. Change these two if your admin is different.
export const ADMIN_LOGIN = "admin";
export const ADMIN_PASSWORD = DEMO_PASSWORD;

// The saved browser state (the token in localStorage) of one account.
export function stateFile(name) {
  return `e2e/.auth/${name}.json`;
}

export async function signIn(page, login, password = DEMO_PASSWORD) {
  await page.goto("/sign-in");
  await page.getByLabel("Enter your username or email address").fill(login);
  await page.getByLabel("Enter your Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/sign-in/);
}

// A name that is new on every run (letters and digits only).
export function uniqueName(prefix) {
  return `${prefix}${Date.now().toString(36)}`;
}
