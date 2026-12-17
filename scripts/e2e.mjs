// End-to-end check with system Chrome: navigation, every lab solution, mobile layout, screenshots.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(root, 'screenshots');
fs.mkdirSync(shots, { recursive: true });

const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((candidate) => candidate && fs.existsSync(candidate));
if (!CHROME) {
  console.error('No Chrome/Edge executable found. Set CHROME_PATH.');
  process.exit(1);
}

const errors = [];
let failed = 0;
const check = (ok, label, detail = '') => {
  if (ok) console.log(`PASS  ${label}`);
  else {
    failed += 1;
    console.log(`FAIL  ${label} ${detail}`);
  }
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(3100);
const activeBefore = (await page.locator('.hc-step.is-active .hc-index').innerText()).trim();
check(activeBefore !== '01', 'hero autoplay advances over time', activeBefore);
await page.locator('.hc-step-btn').nth(2).click();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(shots, 'home-1440.png') });
await page.screenshot({ path: path.join(shots, 'home-1440-full.png'), fullPage: true });

const heroTitle = (await page.locator('.hero-title').innerText()).replace(/\s+/g, ' ');
check(heroTitle.includes('Agent 开发') && heroTitle.includes('从入门到精通'), 'home hero title', heroTitle);
check((await page.locator('.chapter-row').count()) === 10, 'home lists 10 chapters');
check((await page.locator('.phase').count()) === 3, 'home lists 3 phases');
const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowHome <= 1, 'home has no horizontal overflow', `delta=${overflowHome}`);

// Chapter 1 + lab 1 flow
await page.locator('.chapter-row').first().click();
await page.waitForSelector('.chapter-head h1');
await page.waitForTimeout(400);
check((await page.locator('.chapter-head h1').innerText()).includes('重新认识 Agent'), 'chapter 1 opens');
await page.screenshot({ path: path.join(shots, 'chapter-01-1440.png') });
await page.screenshot({ path: path.join(shots, 'chapter-01-1440-full.png'), fullPage: true });

// Every lab in every chapter: load solution, run, expect all pass.
const labResults = [];
for (let id = 1; id <= 10; id += 1) {
  await page.evaluate((chapterId) => {
    window.location.hash = `#/chapter/${chapterId}`;
  }, id);
  await page.waitForFunction((chapterId) => {
    const el = document.querySelector('.chapter-meta');
    return el && document.querySelector('.chapter-big-num')?.textContent?.trim() === String(chapterId).padStart(2, '0');
  }, id);
  await page.waitForTimeout(250);

  const labCount = await page.locator('.lab').count();
  for (let li = 0; li < labCount; li += 1) {
    const lab = page.locator('.lab').nth(li);
    const title = (await lab.locator('.lab-title-row h3').innerText()).trim();
    await lab.scrollIntoViewIfNeeded();

    // Starter should fail at least one check
    await lab.locator('.btn-run').click();
    await lab.waitForFunction((el) => !el.querySelector('.btn-run').disabled && !!el.querySelector('.checks-summary, .run-error'), await lab.elementHandle(), { timeout: 9000 });
    const starterText = await lab.locator('.checks').innerText();
    const starterFailed = /运行出错|通过 \d+ \/ \d+/.test(starterText) && !/全部通过/.test(starterText);

    // Apply solution and run
    await lab.locator('.tool-btn', { hasText: '答案' }).click();
    await lab.locator('.lab-confirm .btn-primary').click();
    await lab.locator('.btn-run').click();
    await lab.locator('.checks-summary.is-pass').waitFor({ timeout: 9000 });
    const passText = (await lab.locator('.checks-summary').innerText()).trim();

    if (id === 1 && li === 0) {
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(shots, 'lab-01-passed-1440.png') });
      await lab.locator('.tool-btn', { hasText: '输出' }).count(); // noop
    }
    labResults.push({ chapter: id, title, starterFailed, passText });
  }
}
check(labResults.length === 11, 'all 11 labs found and exercised', `found ${labResults.length}`);
for (const r of labResults) {
  check(r.starterFailed && r.passText.includes('全部通过'), `lab ch${r.chapter}: ${r.title}`, JSON.stringify(r));
}

// Screenshot harness chapter + its labs with solution applied
await page.evaluate(() => {
  window.location.hash = '#/chapter/9';
});
await page.waitForSelector('.chapter-big-num');
await page.waitForTimeout(500);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shots, 'chapter-09-1440.png') });
await page.evaluate(() => {
  document.getElementById('lab-lab-09a')?.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(350);
await page.screenshot({ path: path.join(shots, 'chapter-09-lab-1440.png') });

// Progress persisted
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('agent-dev-mastery:progress:v1') || '{}'));
check(Array.isArray(stored.completed) && stored.completed.length === 10, 'progress: 10 chapters completed', JSON.stringify(stored.completed));
check(Array.isArray(stored.solved) && stored.solved.length === 11, 'progress: 11 labs solved', String(stored.solved?.length));

// Chapter complete toggle
const toggleBtn = page.locator('.chapter-complete button');
check((await toggleBtn.innerText()).includes('已完成'), 'chapter complete button reflects state');
await toggleBtn.click();
await page.waitForTimeout(200);
check((await toggleBtn.innerText()).includes('完成本章'), 'chapter complete button toggles off');
await toggleBtn.click();
await page.waitForTimeout(200);

// TOC popover
await page.locator('.topbar-btn').click();
await page.waitForSelector('.toc-pop');
check((await page.locator('.toc-pop-item').count()) === 7, 'chapter 9 TOC has 7 sections', String(await page.locator('.toc-pop-item').count()));
await page.screenshot({ path: path.join(shots, 'chapter-09-toc-1440.png') });
await page.locator('.toc-pop-item').nth(4).click();
await page.waitForTimeout(700);
check((await page.locator('.toc-pop').count()) === 0, 'TOC closes after jump');

// Reset modal
await page.locator('.side-reset').click();
await page.waitForSelector('.modal');
await page.screenshot({ path: path.join(shots, 'reset-modal-1440.png') });
await page.locator('.modal .btn-danger').click();
await page.waitForTimeout(300);
const afterReset = await page.evaluate(() => JSON.parse(localStorage.getItem('agent-dev-mastery:progress:v1') || '{}'));
check((afterReset.completed || []).length === 0 && (afterReset.solved || []).length === 0, 'reset clears progress');

// Mobile
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mp = await mobile.newPage();
mp.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`mobile console: ${msg.text()}`);
});
mp.on('pageerror', (err) => errors.push(`mobile pageerror: ${err.message}`));
await mp.goto(BASE, { waitUntil: 'networkidle' });
await mp.waitForTimeout(1200);
await mp.locator('.hc-step-btn').nth(2).click();
await mp.evaluate(() => window.scrollTo(0, 0));
await mp.waitForTimeout(350);
await mp.screenshot({ path: path.join(shots, 'home-390.png') });
await mp.screenshot({ path: path.join(shots, 'home-390-full.png'), fullPage: true });
const overflowMobileHome = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowMobileHome <= 1, 'mobile home has no horizontal overflow', `delta=${overflowMobileHome}`);

await mp.evaluate(() => {
  window.location.hash = '#/chapter/9';
});
await mp.waitForSelector('.chapter-head');
await mp.waitForTimeout(600);
await mp.screenshot({ path: path.join(shots, 'chapter-09-390.png') });
const overflowMobileChapter = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowMobileChapter <= 1, 'mobile chapter has no horizontal overflow', `delta=${overflowMobileChapter}`);

// Mobile sidebar drawer
await mp.locator('.topbar-menu').click();
await mp.waitForTimeout(450);
await mp.screenshot({ path: path.join(shots, 'mobile-drawer-390.png') });
check(await mp.locator('.sidebar.is-open').count() === 1, 'mobile sidebar opens');
await mp.locator('.sidebar-backdrop').click({ position: { x: 350, y: 400 } });
await mp.waitForTimeout(350);

// Mobile lab
await mp.evaluate(() => {
  document.getElementById('lab-lab-09a')?.scrollIntoView({ block: 'start' });
});
await mp.waitForTimeout(350);
await mp.screenshot({ path: path.join(shots, 'mobile-lab-390.png') });

// Reduced motion: hero stays at step 0 until user acts
const rm = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const rp = await rm.newPage();
await rp.goto(BASE, { waitUntil: 'networkidle' });
await rp.waitForTimeout(1500);
const activeStep = await rp.locator('.hc-step.is-active .hc-index').innerText();
check(activeStep.trim() === '01', 'reduced motion disables hero autoplay', activeStep);

check(errors.length === 0, 'no browser console/page errors', errors.join(' | '));

await browser.close();
console.log(`\n${failed === 0 ? 'E2E OK' : `E2E FAILED (${failed})`}`);
if (failed) process.exit(1);
