import { expect, test } from "@playwright/test";
import { signIn, stateFile, uniqueName } from "./helpers";

test.describe("an account", () => {
  test("is created in two parts, then signs in", async ({ page }, testInfo) => {
    // Laravel allows 5 sign ups a minute, so only the desktop run creates one.
    test.skip(testInfo.project.name !== "desktop", "desktop only");
    const username = uniqueName("e2e");

    await page.goto("/sign-up");
    await page
      .getByLabel("Enter your email address")
      .fill(`${username}@example.com`);
    await page.getByLabel("User name").fill(username);
    await page.getByLabel("Contact Number").fill("0991234567");
    await page.getByLabel("Enter your Password").fill("E2e-pass-123");
    await page.getByRole("button", { name: "Next" }).click();

    await page.getByLabel("Job field").selectOption({ index: 1 });
    await page.getByLabel("Job title").selectOption({ index: 1 });
    await page.getByLabel("City").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Finish" }).click();

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(
      page.getByText("Your account was created. Please sign in."),
    ).toBeVisible();

    await signIn(page, username, "E2e-pass-123");
    await expect(
      page.getByRole("heading", { name: "Complete your profile" }),
    ).toBeVisible();
  });

  test("shows an error for a wrong password", async ({ page }) => {
    await page.goto("/sign-in");
    await page
      .getByLabel("Enter your username or email address")
      .fill(uniqueName("nobody"));
    await page.getByLabel("Enter your Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator(".alert-error")).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

test.describe("Sara", () => {
  test.use({ storageState: stateFile("sara") });

  test("sends a message to Ali", async ({ page }) => {
    const text = `Hello from the e2e test ${Date.now()}`;

    await page.goto("/messages");
    await page.getByText("Ali Plumbing").first().click();
    await expect(page).toHaveURL(/\/messages\/\d+/);

    await page.getByLabel("Message").fill(text);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(text)).toBeVisible();
  });
});
