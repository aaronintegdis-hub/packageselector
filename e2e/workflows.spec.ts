import { expect, test } from "@playwright/test";

const parseCurrency = (text: string | null) => {
  if (!text) return 0;
  return Number(text.replace(/[^0-9.]/g, ""));
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("wizard completion workflow", async ({ page }) => {
  await page.waitForSelector('[data-testid="wizard-style"] option');
  await page.selectOption('[data-testid="wizard-style"]', "Modern");
  await page.click('[data-testid="wizard-next"]');

  await page.fill("#wizard-interiorDoors", "18");
  await page.fill("#wizard-exteriorDoors", "4");
  await page.click('[data-testid="wizard-next"]');

  await page.click("#wizard-installation");
  await page.click('[data-testid="wizard-submit"]');

  await expect(page.locator('[data-testid="wizard-result"]')).toBeVisible();
  const total = parseCurrency(await page.locator('[data-result="total"]').textContent());
  expect(total).toBeGreaterThan(0);
});

test("configurator update workflow", async ({ page }) => {
  await page.waitForSelector('[data-component-id="int_door_trad_ess"]');
  const totalLocator = page.locator('[data-preview="total"]');
  const initialTotal = await totalLocator.textContent();

  await page.fill('[data-component-id="int_door_trad_ess"]', "200");
  await expect(totalLocator).not.toHaveText(initialTotal || "", { timeout: 5000 });
});

test("blueprint upload workflow", async ({ page }) => {
  const fileData = {
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("Blueprint content"),
  };

  await page.setInputFiles('[data-testid="blueprint-input"]', fileData);
  await page.click('[data-testid="blueprint-submit"]');

  await expect(page.locator("#blueprint-feedback")).toContainText("Uploaded sample.pdf");
});
