import { expect, test } from "@playwright/test";
import { stateFile } from "./helpers";

test.describe("the admin", () => {
  test.use({ storageState: stateFile("admin") });

  test("opens the dashboard and the lists", async ({ page }) => {
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "Admin dashboard" }),
    ).toBeVisible();

    await page.goto("/admin/events");
    await expect(page).toHaveURL(/\/admin\/events/);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.goto("/admin/reports");
    await expect(page).toHaveURL(/\/admin\/reports/);
    await expect(page.getByRole("heading").first()).toBeVisible();
  });
});

test.describe("a provider", () => {
  test.use({ storageState: stateFile("ali") });

  test("cannot open the admin pages", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin/);
  });
});
