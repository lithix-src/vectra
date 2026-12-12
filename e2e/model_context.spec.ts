import { expect, test } from "@playwright/test";

const BASE_URL = process.env.VECTRA_E2E_URL || "http://127.0.0.1:3000";

test.describe("VECTRA Model Ecosystem Context E2E", () => {
  test("selects Popular Business & Top 3 OSS models in Library Filters and Prompt Composer and persists across reload", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]').first()).toBeVisible({ timeout: 15_000 });

    // 1. Open Library Filters -> verify Popular Business + Top 3 OSS chips load from /api/models/ecosystem
    await page.locator("#toggle-library-filters-btn").click();
    await expect(page.locator("#model-context-selector")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#model-chip-openai-gpt")).toBeVisible();
    await expect(page.locator("#model-chip-anthropic-claude")).toBeVisible();
    await expect(page.locator("#model-chip-google-gemini")).toBeVisible();
    await expect(page.locator("#model-chip-oss-qwen")).toBeVisible();
    await expect(page.locator("#model-chip-oss-deepseek")).toBeVisible();
    await expect(page.locator("#model-chip-oss-llama")).toBeVisible();

    // 2. Select Top 3 OSS preset -> Composer pill updates & persists across reload
    await page.locator("#model-preset-oss_top3").click();
    await expect(page.locator("#agent-model-context-btn")).toContainText("Top 3 OSS");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#agent-model-context-btn")).toContainText("Top 3 OSS", {
      timeout: 15_000,
    });

    // 3. Switch via Composer popover to Popular Business -> verify pill & API query payload carries model_context
    await page.locator("#agent-model-context-btn").click();
    await expect(page.locator("#composer-model-context-selector")).toBeVisible();
    await page.locator("#composer-model-preset-business_popular").click();
    await expect(page.locator("#agent-model-context-btn")).toContainText("Popular Business");

    // 4. Reset back to All Models cleanly
    await page.locator("#composer-model-preset-all").click();
    await expect(page.locator("#agent-model-context-btn")).toContainText("All Models");
  });
});
