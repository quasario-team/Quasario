import { expect, test } from "@playwright/test";

// Phase 19: the language (English / Arabic) and the colours (dark / light).
test.describe("a visitor", () => {
  test("switches the site to Arabic and back", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

    await page.getByRole("button", { name: "Change language" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByLabel("ماذا تحتاج؟")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "تسجيل الدخول" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "تغيير اللغة" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByLabel("What do you need?")).toBeVisible();
  });

  test("switches between light and dark mode, and it is kept", async ({
    page,
  }) => {
    await page.goto("/");
    const html = page.locator("html");
    const first = await html.getAttribute("data-theme");
    const other = first === "dark" ? "light" : "dark";

    await page
      .getByRole("button", {
        name: other === "light" ? "Light mode" : "Dark mode",
      })
      .click();
    await expect(html).toHaveAttribute("data-theme", other);

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", other);
  });
});
