import { expect, test } from "@playwright/test";

// Phase 20: List | Nearest. The browser says we are in the middle of Damascus.
test.use({
  geolocation: { latitude: 33.5138, longitude: 36.2765 },
  permissions: ["geolocation"],
});

test.describe("a visitor", () => {
  test("opens the nearest 10 and chooses a provider", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Nearest", exact: true }).click();
    await expect(page).toHaveURL(/view=nearest/);

    const planets = page.locator(".near-planet");
    await expect(planets.first()).toBeVisible();
    const count = await planets.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(10);

    // The second planet becomes the chosen card.
    if (count > 1) {
      const name = (
        await page.locator(".near-row-name").first().innerText()
      ).trim();
      await page.locator(".near-row").first().click();
      await expect(page.locator(".near-card-name")).toContainText(name);
    }
    await expect(
      page.locator(".near-card").getByRole("link", { name: "View profile" }),
    ).toBeVisible();

    // Back to the list: the search box is there again.
    await page.getByRole("button", { name: "List", exact: true }).click();
    await expect(page.getByLabel("What do you need?")).toBeVisible();
  });
});
