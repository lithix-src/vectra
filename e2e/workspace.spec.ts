import { expect, test } from "@playwright/test";
import path from "path";

const BASE_URL = process.env.VECTRA_E2E_URL || "http://127.0.0.1:3000";
const SCREENSHOT_DIR = process.env.VECTRA_E2E_SCREENSHOT_DIR || "";

async function maybeSnap(page: import("@playwright/test").Page, name: string) {
  if (!SCREENSHOT_DIR) return;
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), fullPage: false });
}

test.describe("VECTRA Simplified 2-Pane Knowledge Base E2E", () => {
  test("loads clean 2-pane Topic Reader with 9 topics, zero page errors, and tucked power tools", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });

    const topicCards = page.locator('[id^="snap-node-card-"]');
    await expect(topicCards).toHaveCount(9, { timeout: 15_000 });
    await expect(page.locator("#left-rail-snap-view")).toContainText("9 of 9 topics");

    // Clean 2-pane default: Topic Reader + Evidence visible; Agent Brief & graph tools hidden
    const landmarks = [
      "#left-rail-snap-view",
      "#topic-reader-view",
      "#verified-citation-drawer",
      "#agentic-workflow-dock",
      "#target-context-expression-input",
      "#open-ingest-signal-modal-btn",
      "#open-system-menu-btn",
      "#sort-mode-ranked-btn",
      "#sort-mode-latest-btn",
    ];
    for (const selector of landmarks) {
      await expect(page.locator(selector)).toBeVisible();
    }
    await expect(page.locator("#right-rail-inspector")).toBeHidden();
    await expect(page.locator("#graph-mode-tools")).toBeHidden();

    await maybeSnap(page, "01-desktop-clean-2pane");
    expect(pageErrors).toEqual([]);
  });

  test("scrolls Library and Article panes independently without affecting each other", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 820 });
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    const lib = page.locator("#left-library-scroll-list");
    const reader = page.locator("#topic-reader-view");
    await expect(lib).toBeVisible();
    await expect(reader).toBeVisible();

    // Verify both panes have independent internal scroll overflow
    const overflow = await page.evaluate(() => {
      const l = document.getElementById("left-library-scroll-list")!;
      const r = document.getElementById("topic-reader-view")!;
      return {
        libCanScroll: l.scrollHeight > l.clientHeight,
        readerCanScroll: r.scrollHeight > r.clientHeight,
      };
    });
    expect(overflow.libCanScroll).toBe(true);
    expect(overflow.readerCanScroll).toBe(true);

    // 1. Wheel-scroll inside Left Library -> Library moves, Article & Window stay at 0
    const libBox = (await lib.boundingBox())!;
    await page.mouse.move(libBox.x + libBox.width / 2, libBox.y + libBox.height / 2);
    await page.mouse.wheel(0, 420);
    await page.waitForTimeout(150);

    const afterLibScroll = await page.evaluate(() => ({
      libTop: document.getElementById("left-library-scroll-list")!.scrollTop,
      readerTop: document.getElementById("topic-reader-view")!.scrollTop,
      winTop: window.scrollY,
    }));
    expect(afterLibScroll.libTop).toBeGreaterThan(100);
    expect(afterLibScroll.readerTop).toBe(0);
    expect(afterLibScroll.winTop).toBe(0);

    // 2. Wheel-scroll inside Article Reader -> Article moves, Library keeps its exact scrollTop
    const readerBox = (await reader.boundingBox())!;
    await page.mouse.move(readerBox.x + readerBox.width / 2, readerBox.y + readerBox.height / 2);
    await page.mouse.wheel(0, 420);
    await page.waitForTimeout(150);

    const afterReaderScroll = await page.evaluate(() => ({
      libTop: document.getElementById("left-library-scroll-list")!.scrollTop,
      readerTop: document.getElementById("topic-reader-view")!.scrollTop,
      winTop: window.scrollY,
    }));
    expect(afterReaderScroll.readerTop).toBeGreaterThan(100);
    expect(afterReaderScroll.libTop).toBe(afterLibScroll.libTop);
    expect(afterReaderScroll.winTop).toBe(0);
  });

  test("responsive whole-page scroll keeps #agentic-workflow-dock visible and interactive", async ({
    page,
  }) => {
    const viewports = [
      { width: 800, height: 600 },
      { width: 1280, height: 560 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
      await expect(page.locator('[id^="snap-node-card-"]').first()).toBeVisible({
        timeout: 15_000,
      });

      const metrics = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
      }));
      expect(
        metrics.scrollHeight,
        `Expected scrollHeight > innerHeight at ${vp.width}x${vp.height}`
      ).toBeGreaterThan(metrics.innerHeight);

      await page.evaluate(() =>
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })
      );

      const dock = page.locator("#agentic-workflow-dock");
      await expect(dock).toBeVisible();

      const promptInput = dock.locator("#copilot-question-input");
      const briefBtn = dock.getByRole("button", { name: "Executive Brief" });
      await expect(promptInput).toBeVisible();
      await expect(promptInput).toBeEditable();
      await expect(briefBtn).toBeVisible();
      await expect(briefBtn).toBeEnabled();

      const box = await dock.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 2);
      }

      await promptInput.fill("Verify responsive dock input");
      await expect(promptInput).toHaveValue("Verify responsive dock input");
      await expect(dock.locator("#run-subgraph-copilot-btn")).toBeEnabled();
      if (vp.width === 800) {
        await maybeSnap(page, "02-responsive-scroll-800x600");
      }
      await promptInput.fill("");
    }
  });

  test("switches perspectives, filters library, and slides open Agent Brief on Executive Brief", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    const topicCards = page.locator('[id^="snap-node-card-"]');
    await expect(topicCards).toHaveCount(9, { timeout: 15_000 });

    const reader = page.locator("#topic-reader-view");

    // 1. Perspective switching updates Topic Reader cleanly
    await page.locator("#lens-btn-cto").click();
    await expect(page.locator("#lens-btn-cto")).toHaveClass(/bg-emerald-500/);
    await expect(reader).toContainText("Architecture View");

    await page.locator("#lens-btn-contrarian").click();
    await expect(page.locator("#lens-btn-contrarian")).toHaveClass(/bg-rose-500/);
    await expect(reader).toContainText("Skeptic View");

    await page.locator("#lens-btn-c_suite").click();
    await expect(page.locator("#lens-btn-c_suite")).toHaveClass(/bg-sky-500/);
    await expect(reader).toContainText("Executive Summary");

    // 2. Ranked vs Latest toggle & search filtering ("SR 11-7")
    await page.locator("#sort-mode-latest-btn").click();
    await expect(page.locator("#sort-mode-latest-btn")).toHaveClass(/bg-emerald-500/);
    await page.locator("#sort-mode-ranked-btn").click();

    const searchInput = page.locator("#target-context-expression-input");
    await searchInput.fill("SR 11-7");
    await expect(page.locator("#left-rail-snap-view")).toContainText("matching");
    const filteredCount = await topicCards.count();
    expect(filteredCount).toBeGreaterThanOrEqual(1);
    expect(filteredCount).toBeLessThan(9);

    await searchInput.fill("");
    await expect(topicCards).toHaveCount(9);

    // 3. Bottom Agentic Workflow slides open Right Agent Brief drawer
    await page
      .locator("#agentic-workflow-dock")
      .getByRole("button", { name: "Executive Brief" })
      .click();

    const drawer = page.locator("#right-rail-inspector");
    await expect(drawer).toBeVisible();
    const structuredResponse = drawer.locator("#copilot-structured-response");
    await expect(structuredResponse).toBeVisible({ timeout: 50_000 });
    await expect(structuredResponse).toContainText("Bottom-Line Synthesis");
    const responseText = (await structuredResponse.textContent()) || "";
    expect(responseText.trim().length).toBeGreaterThan(40);
    await maybeSnap(page, "03-agent-brief-drawer");

    // Close drawer cleanly to return to 2-pane view
    await page.locator("#close-agent-brief-drawer-btn").click();
    await expect(drawer).toBeHidden();
  });

  test("reveals Knowledge Map tools on demand and opens System menu modals including Auth HMAC", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    // Opt-in Knowledge Map reveals graph tools
    await page.locator("#mode-switch-graph-btn").click();
    await expect(page.locator("#graph-mode-tools")).toBeVisible();
    await page.locator("#mode-switch-reader-btn").click();
    await expect(page.locator("#graph-mode-tools")).toBeHidden();

    // Local LLM Config Modal via System menu
    await page.locator("#open-system-menu-btn").click();
    await page.locator("#open-local-llm-modal-btn").click();
    const llmModal = page.locator("#local-llm-config-modal");
    await expect(llmModal).toBeVisible();
    await llmModal.getByRole("button", { name: "Cancel" }).click();
    await expect(llmModal).toBeHidden();

    // Zero-Trust MCP Gateway Modal via System menu
    await page.locator("#open-system-menu-btn").click();
    await page.locator("#open-mcp-gateway-modal-btn").click();
    const mcpModal = page.locator("#mcp-gateway-modal");
    await expect(mcpModal).toBeVisible();
    await mcpModal.locator("button").first().click();
    await expect(mcpModal).toBeHidden();

    // Enterprise Collector Scheduler Modal via System menu
    await page.locator("#open-system-menu-btn").click();
    await page.locator("#open-collector-scheduler-modal-btn").click();
    const collectorModal = page.locator("#collector-scheduler-modal");
    await expect(collectorModal).toBeVisible();
    await page.locator("#close-collector-scheduler-modal-btn").click();
    await expect(collectorModal).toBeHidden();

    // Tenant Auth Session Modal (HMAC-SHA256 Bearer mint & clear) via System menu
    await page.locator("#open-system-menu-btn").click();
    await page.locator("#open-auth-session-modal-btn").click();
    const authModal = page.locator("#auth-session-modal");
    await expect(authModal).toBeVisible();
    await page.locator("#mint-auth-token-btn").click();
    await expect(authModal).toContainText("Signed Token Active", { timeout: 10_000 });
    await maybeSnap(page, "04-auth-session-active");
    await page.locator("#clear-auth-token-btn").click();
    await expect(authModal).toContainText("Dev Mode (No Token)");
    await authModal.locator("button").first().click();
    await expect(authModal).toBeHidden();
  });
});
