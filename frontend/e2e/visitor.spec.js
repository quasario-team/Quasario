import { expect, test } from "@playwright/test";

test.describe("a visitor", () => {
  test("searches and opens the page of a provider", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Quasario" })).toBeVisible();

    await page.getByLabel("What do you need?").fill("Ali");
    await page.locator("button.search-button").click();

    await page.getByText("Ali Plumbing").first().click();
    await expect(page).toHaveURL(/\/p\/\d+/);
    await expect(
      page.getByRole("heading", { name: "Endorsements" }),
    ).toBeVisible();
  });

  test("sees the accepted events", async ({ page }) => {
    await page.goto("/events");
    await expect(page.locator(".event-card").first()).toBeVisible();
  });

  test("asks the assistant and gets a plumber", async ({ page }) => {
    await page.goto("/assistant");
    await page
      .getByLabel("What is the problem you are facing?")
      .fill("عندي تسريب مي");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText("Ali Plumbing").first()).toBeVisible();
  });

  test("is sent to Sign in from a private page", async ({ page }) => {
    await page.goto("/messages");
    await expect(page).toHaveURL(/\/sign-in/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});
