import { expect, test } from "@playwright/test";
import path from "path";

const BASE_URL = process.env.VECTRA_E2E_URL || "http://127.0.0.1:3000";
const SCREENSHOT_DIR = process.env.VECTRA_E2E_SCREENSHOT_DIR || "";

async function maybeSnap(page: import("@playwright/test").Page, name: string) {
  if (!SCREENSHOT_DIR) return;
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), fullPage: false });
}

test.describe("VECTRA Saveable Prompted Reports E2E", () => {
  test("saves two distinct prompted reports, switches output per report, regenerates on edit, exports Memo & deletes cleanly", async ({
    page,
  }) => {
    const tag = Date.now().toString().slice(-5);
    const govTitle = `EU AI Act Audit ${tag}`;
    const archTitle = `vLLM TCO Review ${tag}`;

    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    // 1. Prompt Report #1 (Governance & Risk) and save it
    const promptInput = page.locator("#copilot-question-input");
    const [govRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/copilot/query"), { timeout: 50_000 }),
      (async () => {
        await promptInput.fill(
          "Assess EU AI Act Annex IV, OCC SR 11-7, and MCP OAuth governance risks across financial AI."
        );
        await promptInput.press("Enter");
      })(),
    ]);
    expect(govRes.status()).toBe(200);
    await expect(page.locator("#copilot-structured-response")).toBeVisible({ timeout: 45_000 });

    await page.locator("#save-current-brief-as-report-btn").click();
    await page.locator("#save-report-title-input").fill(govTitle);
    await page.locator("#confirm-save-report-btn").click();

    await expect(page.locator("#saved-report-view")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#saved-report-title-input")).toHaveValue(govTitle);
    await expect(page.locator("#saved-report-view")).toContainText("Governance & Risk");
    const govSynthesisText =
      (await page.locator("#saved-report-synthesis-section").textContent()) || "";
    expect(govSynthesisText.trim().length).toBeGreaterThan(40);

    // 2. Prompt Report #2 (Architecture & TCO) and save it
    const [archRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/copilot/query"), { timeout: 50_000 }),
      (async () => {
        await promptInput.fill(
          "Analyze disaggregated vLLM and SGLang KV-cache p99 latency and GPU cluster TCO."
        );
        await promptInput.press("Enter");
      })(),
    ]);
    expect(archRes.status()).toBe(200);
    await expect(page.locator("#copilot-structured-response")).toBeVisible({ timeout: 45_000 });

    await page.locator("#save-current-brief-as-report-btn").click();
    await page.locator("#save-report-title-input").fill(archTitle);
    await page.locator("#confirm-save-report-btn").click();

    await expect(page.locator("#saved-report-title-input")).toHaveValue(archTitle);
    await expect(page.locator("#saved-report-view")).toContainText("Architecture & TCO");
    const archSynthesisText =
      (await page.locator("#saved-report-synthesis-section").textContent()) || "";
    expect(archSynthesisText.trim().length).toBeGreaterThan(40);
    expect(archSynthesisText).not.toBe(govSynthesisText);

    // 3. Reload page -> open Reports tab -> switch between Report #1 and Report #2
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });
    await page.locator("#library-mode-reports-btn").click();

    const govCard = page
      .locator('[id^="saved-report-card-"]')
      .filter({ hasText: govTitle })
      .first();
    const archCard = page
      .locator('[id^="saved-report-card-"]')
      .filter({ hasText: archTitle })
      .first();
    await expect(govCard).toBeVisible({ timeout: 10_000 });
    await expect(archCard).toBeVisible({ timeout: 10_000 });

    await govCard.locator("button").first().click();
    await expect(page.locator("#saved-report-view")).toContainText("Governance & Risk");
    await expect(page.locator("#saved-report-synthesis-section")).toHaveText(govSynthesisText);

    await archCard.locator("button").first().click();
    await expect(page.locator("#saved-report-view")).toContainText("Architecture & TCO");
    await expect(page.locator("#saved-report-synthesis-section")).toHaveText(archSynthesisText);
    await maybeSnap(page, "13-saved-report-view");

    // 4. Edit prompt on Report #2 -> Save & Regenerate -> output & scheme fully change to Claim vs. Reality
    await page
      .locator("#saved-report-prompt-input")
      .fill("Compare vendor claims against builder field reality and audited production proof.");
    const [regenRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/reports/") && r.request().method() === "PATCH", {
        timeout: 50_000,
      }),
      page.locator("#regenerate-saved-report-btn").click(),
    ]);
    expect(regenRes.status()).toBe(200);
    await expect(page.locator("#saved-report-view")).toContainText("Claim vs. Reality", {
      timeout: 20_000,
    });
    await expect(page.locator("#saved-report-synthesis-section")).not.toHaveText(archSynthesisText);

    // 5. Export Report-specific Memo (.md) & Slides (.pptx) -> verify content & headers
    const [memoRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/export/brief"), { timeout: 15_000 }),
      page.locator("#report-export-memo-btn").click(),
    ]);
    expect(memoRes.status()).toBe(200);
    const memoBody = await memoRes.text();
    expect(memoBody).toContain(archTitle);
    expect(memoBody).toContain("Report-Specific Key Findings");

    const [pptxRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/export/pptx"), { timeout: 15_000 }),
      page.locator("#report-export-pptx-btn").click(),
    ]);
    expect(pptxRes.status()).toBe(200);
    expect(pptxRes.headers()["content-type"] || "").toContain("presentationml.presentation");
    expect((await pptxRes.body()).byteLength).toBeGreaterThan(10_000);

    // 6. Launch Boardroom Mode from Saved Report -> verify report synthesis renders in /present/[sessionId]
    const regenSynthesisText =
      ((await page.locator("#saved-report-synthesis-section p").first().textContent()) || "").trim();
    await page.locator("#report-present-btn").click();
    await page.waitForURL(/\/present\/boardroom-/, { timeout: 15_000 });
    await expect(page.locator("#boardroom-report-synthesis")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#boardroom-report-synthesis")).toContainText("Claim vs. Reality");
    if (regenSynthesisText.length > 20) {
      await expect(page.locator("#boardroom-synthesis-text")).toContainText(
        regenSynthesisText.slice(0, 40)
      );
    }

    // 7. Return to workspace and delete both test reports so live state stays clean
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });
    await page.locator("#library-mode-reports-btn").click();
    await archCard.locator('[id^="delete-saved-report-"]').click();
    await expect(archCard).toHaveCount(0, { timeout: 10_000 });
    await govCard.locator('[id^="delete-saved-report-"]').click();
    await expect(govCard).toHaveCount(0, { timeout: 10_000 });
  });
});
