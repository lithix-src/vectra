import { expect, test } from "@playwright/test";
import path from "path";

const BASE_URL = process.env.VECTRA_E2E_URL || "http://127.0.0.1:3000";
const SCREENSHOT_DIR = process.env.VECTRA_E2E_SCREENSHOT_DIR || "";

async function maybeSnap(page: import("@playwright/test").Page, name: string) {
  if (!SCREENSHOT_DIR) return;
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), fullPage: false });
}

test.describe("VECTRA Deep Interactive UI Flows & Zero-Error Audit", () => {
  test("exercises Library Filters drawer, sector filtering, Market Pulse & Connected Sources", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    const topicCards = page.locator('[id^="snap-node-card-"]');
    await expect(topicCards).toHaveCount(9, { timeout: 15_000 });

    await page.locator("#toggle-library-filters-btn").click();
    const drawer = page.locator("#library-filters-drawer");
    await expect(drawer).toBeVisible();

    // Sector filter -> Financial Services -> narrow list
    await page.locator("#vertical-filter-financial-services").click();
    await expect(topicCards.first()).toBeVisible();
    await expect
      .poll(async () => topicCards.count(), { timeout: 10_000 })
      .toBeLessThan(9);
    await expect
      .poll(async () => topicCards.count(), { timeout: 5_000 })
      .toBeGreaterThanOrEqual(1);

    // Expand Market Pulse & Connected Sources inside Filters drawer
    await drawer.getByRole("button", { name: /Market Pulse/i }).click();
    await expect(drawer.locator("svg circle").first()).toBeVisible();
    await drawer.getByRole("button", { name: /Connected Sources/i }).click();
    await expect(page.locator("#inbound-newsletter-email-alias")).toBeVisible();
    await maybeSnap(page, "05-filters-drawer-open");

    // Reset sector filter -> back to 9 topics
    await page.locator("#vertical-filter-all-verticals").click();
    await expect(topicCards).toHaveCount(9, { timeout: 10_000 });
  });

  test("exercises Topic Reader tabs (Evidence, Connections, Notes), wikilink autocomplete & priority weight", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#topic-reader-view")).toBeVisible({ timeout: 15_000 });
    const initialTitle = (await page.locator("#inspector-active-node-title").textContent()) || "";

    // Expand Priority weight & match drivers
    await page.getByRole("button", { name: /Priority weight/i }).click();
    await expect(page.locator("#consultant-weight-slider")).toBeVisible();
    await expect(page.locator("#context-match-rationale-card")).toBeVisible();

    // Connections tab -> jump to a linked topic
    await page.locator("#right-tab-associations").click();
    await expect(page.locator("#data-association-navigator")).toBeVisible();
    const firstJump = page.locator('[id^="jump-assoc-node-"]').first();
    await expect(firstJump).toBeVisible();
    await firstJump.click();
    await expect(page.locator("#inspector-active-node-title")).not.toHaveText(initialTitle);

    // Notes tab -> verify wikilink autocomplete dropdown & clean save
    await page.locator("#right-tab-notes").click();
    await expect(page.locator("#obsidian-wikilink-editor")).toBeVisible();
    const textarea = page.locator("#consultant-note-textarea");
    const originalNote = await textarea.inputValue();
    await textarea.fill(`${originalNote}\n[[MCP`);
    await expect(page.locator("#wikilink-autocomplete-dropdown")).toBeVisible();
    await maybeSnap(page, "06-topic-notes-autocomplete");
    // Restore original note and persist cleanly
    await textarea.fill(originalNote);
    await page.locator("#save-consultant-note-btn").click();
    await expect(page.locator("#wikilink-save-confirmation")).toBeVisible({ timeout: 10_000 });
  });

  test("exercises Knowledge Map, relation filters, Cypher Score Math modal & Evidence Matrix", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    // Switch to Knowledge Map
    await page.locator("#mode-switch-graph-btn").click();
    await expect(page.locator("#graph-mode-tools")).toBeVisible();
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#map-node-inspector-badge")).toContainText("Signal Score");
    await expect(page.locator("#associative-graph-canvas-container")).toContainText(
      "Number = Signal Score"
    );

    // Clicking rendered canvas nodes (outer circle + title pill) switches selection cleanly
    await page.waitForTimeout(1400);
    const canvasBox = await page.locator("#associative-graph-canvas-container canvas").first().boundingBox();
    expect(canvasBox).not.toBeNull();
    const detectedNodes = await page.evaluate(() => {
      const c = document.querySelector("#associative-graph-canvas-container canvas") as HTMLCanvasElement | null;
      const ctx = c?.getContext("2d");
      if (!c || !ctx) return [] as Array<{ x: number; y: number }>;
      const dpr = window.devicePixelRatio || 1;
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      const clusters: Array<{ x: number; y: number; n: number }> = [];
      for (let y = 32; y < c.height - 48; y += 3) {
        for (let x = 32; x < c.width - 32; x += 3) {
          const i = (y * c.width + x) * 4;
          if (data[i] > 210 && data[i + 1] > 215 && data[i + 2] > 220) {
            const px = x / dpr, py = y / dpr;
            const hit = clusters.find((cl) => Math.hypot(cl.x - px, cl.y - py) < 38);
            if (!hit) clusters.push({ x: px, y: py, n: 1 });
            else {
              hit.x = (hit.x * hit.n + px) / (hit.n + 1);
              hit.y = (hit.y * hit.n + py) / (hit.n + 1);
              hit.n += 1;
            }
          }
        }
      }
      return clusters.filter((cl) => cl.n >= 2).map((cl) => ({ x: Math.round(cl.x), y: Math.round(cl.y) }));
    });
    expect(detectedNodes.length).toBeGreaterThanOrEqual(2);
    const clickedTitles = new Set<string>();
    for (const [i, pt] of detectedNodes.slice(0, 3).entries()) {
      await page.mouse.click(canvasBox!.x + pt.x + (i % 2 === 0 ? 12 : 0), canvasBox!.y + pt.y + (i % 2 === 0 ? 0 : 26));
      await page.waitForTimeout(180);
      await page.mouse.move(canvasBox!.x + 8, canvasBox!.y + 8);
      await page.waitForTimeout(120);
      clickedTitles.add((await page.locator("#map-node-inspector-badge span").first().innerText()).trim());
    }
    expect(clickedTitles.size).toBeGreaterThanOrEqual(2);

    // Drag resize handle to widen the Topics panel in Knowledge Map mode
    const leftRail = page.locator("#left-rail-snap-view");
    const resizeHandle = page.locator("#left-rail-resize-handle");
    const initialRailBox = await leftRail.boundingBox();
    const handleBox = await resizeHandle.boundingBox();
    expect(initialRailBox).not.toBeNull();
    expect(handleBox).not.toBeNull();
    await page.mouse.move(
      handleBox!.x + handleBox!.width / 2,
      handleBox!.y + handleBox!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      handleBox!.x + handleBox!.width / 2 + 150,
      handleBox!.y + handleBox!.height / 2,
      { steps: 8 }
    );
    await page.mouse.up();
    const resizedRailBox = await leftRail.boundingBox();
    expect(resizedRailBox!.width).toBeGreaterThan(initialRailBox!.width + 100);

    // Clicking a topic in the list expands it fully with readable thesis & Open Article action
    const secondCard = page.locator('[id^="snap-node-card-"]').nth(1);
    await secondCard.click();
    await expect(secondCard).toHaveAttribute("data-expanded", "true");
    await expect(secondCard.locator('[id^="expanded-topic-body-"]')).toBeVisible();
    await expect(secondCard.getByRole("button", { name: "Open Article" })).toBeVisible();
    await maybeSnap(page, "14-knowledge-map-resized");

    await page.locator("#relation-filter-regulates").click();
    await expect(page.locator("#relation-filter-regulates")).toHaveClass(/bg-sky-500/);
    await page.locator("#relation-filter-all").click();

    // Open Cypher & Score Math Modal
    await page.locator("#open-cypher-math-modal-btn").click();
    const cypherModal = page.locator("#cypher-score-math-modal");
    await expect(cypherModal).toBeVisible();
    await expect(page.locator("#apache-age-cypher-code")).toContainText("cypher(", {
      timeout: 10_000,
    });
    await maybeSnap(page, "07-knowledge-map-cypher");
    await page.locator("#close-cypher-math-modal-btn").click();
    await expect(cypherModal).toBeHidden();

    // Switch to Evidence Matrix -> click source badge -> returns to Article Evidence
    await page.locator("#mode-switch-matrix-btn").click();
    const matrix = page.locator("#variant-diff-matrix-view");
    await expect(matrix).toBeVisible();
    await expect(matrix.locator("tbody tr")).toHaveCount(9);
    await maybeSnap(page, "08-evidence-matrix");

    await matrix.locator("tbody button").first().click();
    await expect(page.locator("#topic-reader-view")).toBeVisible();
    await expect(page.locator("#verified-citation-drawer")).toBeVisible();
  });

  test("exercises bottom scope popover, Enter-key custom query, Add modal, Cmd+K & live MCP RPC", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    // Bottom scope popover
    await page.locator("#agent-context-scope-btn").click();
    await expect(page.locator("#copilot-select-all-visible-btn")).toBeVisible();
    await page.locator("#agent-context-scope-btn").click();

    // Custom typed query submitted with Enter key -> slides open Agent Brief
    const promptInput = page.locator("#copilot-question-input");
    await promptInput.fill("Summarize the top 2026 enterprise AI production proof points.");
    await promptInput.press("Enter");
    await expect(page.locator("#right-rail-inspector")).toBeVisible();
    await expect(page.locator("#copilot-structured-response")).toBeVisible({ timeout: 50_000 });
    await page.locator("#close-agent-brief-drawer-btn").click();

    // Add Knowledge modal
    await page.locator("#open-ingest-signal-modal-btn").click();
    const ingestModal = page.locator("#ingest-signal-modal");
    await expect(ingestModal).toBeVisible();
    await maybeSnap(page, "09-ingest-signal-modal");
    await ingestModal.getByRole("button", { name: "Cancel" }).click();
    await expect(ingestModal).toBeHidden();

    // Cmd+K command palette search & jump
    await page.locator("#open-system-menu-btn").click();
    await page.locator("#open-cmdk-palette-btn").click();
    const cmdkInput = page.locator("[cmdk-input]");
    await expect(cmdkInput).toBeVisible();
    await cmdkInput.fill("Model Context Protocol");
    await page.locator("[cmdk-item]").first().click();
    await expect(page.locator("#inspector-active-node-title")).toContainText("Model Context Protocol");

    // Live Zero-Trust MCP Gateway JSON-RPC 2.0 call
    await page.locator("#open-system-menu-btn").click();
    await page.locator("#open-mcp-gateway-modal-btn").click();
    const mcpModal = page.locator("#mcp-gateway-modal");
    await expect(mcpModal).toBeVisible();
    await mcpModal.getByRole("button", { name: /vectra_get_rls_subgraph/ }).click();
    await expect(mcpModal).toContainText("jsonrpc", { timeout: 10_000 });
    await mcpModal.locator("button").first().click();
  });

  test("launches Boardroom Projection vs. Private Speaker Console with zero private-note leakage", async ({
    page,
  }) => {
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    // Launch Boardroom via Export menu (same-tab navigation to /present/[sessionId])
    await page.locator("#open-export-menu-btn").click();
    await Promise.all([
      page.waitForURL(/\/present\/.+/, { timeout: 15_000 }),
      page.locator("#launch-boardroom-mode-btn").click(),
    ]);

    // Client Projection View: private speaker notes must remain hidden
    await expect(page.getByText("BOARDROOM PROJECTION VIEW")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator("#boardroom-slide-btn-0")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#presenter-private-field-notes")).toHaveCount(0);
    await maybeSnap(page, "10-boardroom-projection");

    // Keyboard slide advance
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#boardroom-slide-btn-1")).toHaveClass(/border-sky-400/);

    // Speaker Console (?role=presenter): private speaker notes visible
    const presenterUrl = `${page.url()}?role=presenter`;
    await page.goto(presenterUrl, { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/SPEAKER CONSOLE/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#presenter-private-field-notes")).toBeVisible({
      timeout: 15_000,
    });
    await maybeSnap(page, "11-boardroom-speaker");
  });

  test("verifies zero console errors, zero HTTP >= 400 responses, and working Slides/Memo exports", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const badResponses: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`);
    });

    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    // Exercise Slides (.pptx) & Memo (.md) export HTTP responses
    await page.locator("#open-export-menu-btn").click();
    const [pptxRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/export/pptx"), { timeout: 15_000 }),
      page.locator("#header-export-pptx-btn").click(),
    ]);
    expect(pptxRes.status()).toBe(200);

    await page.locator("#open-export-menu-btn").click();
    const [briefRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/export/brief"), { timeout: 15_000 }),
      page.getByRole("button", { name: /Export Memo/i }).click(),
    ]);
    expect(briefRes.status()).toBe(200);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(badResponses).toEqual([]);
  });

  test("persists generated Agent Brief into History across reload, replays it, and deletes cleanly", async ({
    page,
  }) => {
    const marker = `Brief replay check ${Date.now().toString().slice(-6)}`;
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });

    const promptInput = page.locator("#copilot-question-input");
    await promptInput.fill(marker);
    await promptInput.press("Enter");
    await expect(page.locator("#copilot-structured-response")).toBeVisible({ timeout: 50_000 });

    // Full page reload -> open Agent Brief drawer -> open History -> replay saved brief -> delete
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator('[id^="snap-node-card-"]')).toHaveCount(9, { timeout: 15_000 });
    await page.locator("#toggle-agent-brief-drawer-btn").click();
    await expect(page.locator("#right-rail-inspector")).toBeVisible();

    await page.locator("#toggle-brief-history-btn").click();
    const historyPanel = page.locator("#brief-history-panel");
    await expect(historyPanel).toBeVisible();
    await expect(historyPanel).toContainText(marker, { timeout: 10_000 });
    await maybeSnap(page, "12-brief-history-panel");

    // Replay the saved brief from history
    const savedRow = historyPanel.locator('[id^="brief-history-item-"]').filter({ hasText: marker }).first();
    await savedRow.locator("button").first().click();
    await expect(page.locator("#copilot-structured-response")).toBeVisible();

    // Re-open History and delete the test brief so live state stays clean
    await page.locator("#toggle-brief-history-btn").click();
    const rowToDelete = historyPanel.locator('[id^="brief-history-item-"]').filter({ hasText: marker }).first();
    await rowToDelete.locator('[id^="delete-brief-history-"]').click();
    await expect(historyPanel).not.toContainText(marker, { timeout: 10_000 });
  });
});
