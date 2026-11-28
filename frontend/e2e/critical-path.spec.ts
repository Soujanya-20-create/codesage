import { expect, test } from "@playwright/test";

test("landing page renders hero and navigation links", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Repository intelligence, reimagined/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Sign in/i }).first()).toBeVisible();
});
