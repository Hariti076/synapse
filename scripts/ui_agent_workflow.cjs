/** End-to-end Agent Console workflow via Playwright (real UI). */
const { chromium } = require('../frontend/node_modules/playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const outDir = path.join(__dirname, '..', 'docs', 'acceptance');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const log = [];

  const step = async (name, fn) => {
    try {
      await fn();
      log.push({ step: name, ok: true });
    } catch (e) {
      log.push({ step: name, ok: false, error: String(e) });
      throw e;
    }
  };

  await step('signin', async () => {
    await page.goto('http://127.0.0.1:5173/signin', { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).fill('admin@nexora.tech');
    await page.getByLabel(/password/i).fill('NexoraDemo!2026');
    await page.getByLabel(/organization/i).fill('nexora');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL(/\/app/, { timeout: 20000 });
  });

  await step('agent_console_visible', async () => {
    await page.goto('http://127.0.0.1:5173/app', { waitUntil: 'networkidle' });
    await page.getByText('Assign mission', { exact: true }).waitFor({ timeout: 15000 });
    await page.getByText(/DEMO EVENT SIMULATOR/i).waitFor();
  });

  await step('run_mission', async () => {
    await page.locator('form input').first().fill('UI workflow: concurrency risk');
    await page
      .locator('form textarea')
      .fill(
        'Assess Payment API concurrency increase without pool changes. Recall org memory and request human approval.',
      );
    await page.getByRole('button', { name: /Run mission/i }).click();
    // Wait for mission detail / tool log (mission can take a while)
    await page.getByText(/Tool execution log|Selected tools|Approval/i).first().waitFor({ timeout: 240000 });
  });

  await step('approval_controls_present', async () => {
    await page.getByRole('button', { name: /Approve recommendation/i }).waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: /^Reject$/i }).waitFor();
  });

  await page.screenshot({
    path: path.join(outDir, 'screenshots', 'ui-workflow-mission-desktop.png'),
    fullPage: true,
  });

  await step('learning_lab_page', async () => {
    await page.goto('http://127.0.0.1:5173/app/learning-lab', { waitUntil: 'networkidle' });
    await page.getByText(/three memory modes|Compare three/i).waitFor({ timeout: 15000 });
  });

  fs.writeFileSync(path.join(outDir, 'ui_workflow.json'), JSON.stringify({ pass: true, log }, null, 2));
  console.log(JSON.stringify({ pass: true, log }, null, 2));
  await browser.close();
})().catch(async (e) => {
  const outDir = path.join(__dirname, '..', 'docs', 'acceptance');
  fs.writeFileSync(
    path.join(outDir, 'ui_workflow.json'),
    JSON.stringify({ pass: false, error: String(e) }, null, 2),
  );
  console.error(e);
  process.exit(1);
});
