// End-to-end check with system Chrome/Edge: navigation, all 54 labs, mobile layout, screenshots.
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

const STORAGE_KEY = 'xiaoheimiao-agent-class:progress:v2';
const TOTAL_CHAPTERS = 20;
const TOTAL_LABS = 54;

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

const heroTitle = (await page.locator('.hero-title').innerText()).replace(/\s+/g, '');
check(heroTitle.includes('小黑喵') && heroTitle.includes('Agent开发') && heroTitle.includes('小课堂'), 'home hero title', heroTitle);
check((await page.locator('.chapter-row').count()) === TOTAL_CHAPTERS, 'home lists 20 chapters');
check((await page.locator('.phase').count()) === 5, 'home lists 5 phases');
const statValues = (await page.locator('.hero-stats dd').allInnerTexts()).map((s) => s.trim());
check(statValues.join(',') === `20,${TOTAL_LABS},20,5`, 'home stats show 20 / 54 / 20 / 5', statValues.join(','));
const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowHome <= 1, 'home has no horizontal overflow', `delta=${overflowHome}`);

// Chapter 1 + first lab flow
await page.locator('.chapter-row').first().click();
await page.waitForSelector('.chapter-head h1');
await page.waitForTimeout(400);
check((await page.locator('.chapter-head h1').innerText()).includes('从 Token 到对话'), 'chapter 1 opens');
await page.screenshot({ path: path.join(shots, 'chapter-01-1440.png') });

let totalDiagrams = 0;
let totalTables = 0;
let totalSections = 0;
let totalDeepDives = 0;
const labResults = [];
let guideChecked = false;
for (let id = 1; id <= TOTAL_CHAPTERS; id += 1) {
  await page.evaluate((chapterId) => {
    window.location.hash = `#/chapter/${chapterId}`;
  }, id);
  await page.waitForFunction((chapterId) => {
    const el = document.querySelector('.chapter-big-num');
    return el && el.textContent?.trim() === String(chapterId).padStart(2, '0');
  }, id);
  await page.waitForTimeout(180);

  const diagrams = await page.locator('.diagram').count();
  const diagramSvgs = await page.locator('.diagram .dg-svg').count();
  totalDiagrams += diagrams;
  check(diagrams === diagramSvgs, `chapter ${id}: every diagram renders`, `${diagramSvgs}/${diagrams}`);
  totalTables += await page.locator('.data-table').count();
  totalSections += await page.locator('.chapter-section').count();
  const dd = page.locator('#deepdive');
  if ((await dd.count()) === 1) {
    const qaCount = await dd.locator('.dd-qa-item').count();
    const pitfallCount = await dd.locator('.dd-pitfalls li').count();
    const workedCount = await dd.locator('.dd-worked li').count();
    if (qaCount >= 3 && pitfallCount >= 2 && workedCount >= 3) totalDeepDives += 1;
  }

  const labCount = await page.locator('.lab').count();
  check(labCount >= 2, `chapter ${id}: has at least 2 labs`, String(labCount));

  for (let li = 0; li < labCount; li += 1) {
    const lab = page.locator('.lab').nth(li);
    const title = (await lab.locator('.lab-title-row h3').innerText()).trim();
    await lab.scrollIntoViewIfNeeded();

    // Starter must fail at least one check
    await lab.locator('.btn-run').click();
    await lab.waitForFunction(
      (el) => !el.querySelector('.btn-run').disabled && !!el.querySelector('.checks-summary, .run-error'),
      await lab.elementHandle(),
      { timeout: 9000 }
    );
    const starterText = await lab.locator('.checks').innerText();
    const starterFailed = /运行出错|通过 \d+ \/ \d+/.test(starterText) && !/全部通过/.test(starterText);

    // Apply reference solution and run
    await lab.locator('.tool-btn', { hasText: '答案' }).click();
    await lab.locator('.lab-confirm .btn-primary').click();
    await lab.locator('.btn-run').click();
    await lab.locator('.checks-summary.is-pass').waitFor({ timeout: 9000 });
    const passText = (await lab.locator('.checks-summary').innerText()).trim();

    if (id === 1 && li === 0) {
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(shots, 'lab-01-passed-1440.png') });
      await lab.locator('.tool-btn', { hasText: '精讲' }).click();
      await lab.locator('.lab-guide').waitFor({ timeout: 3000 });
      const guideText = await lab.locator('.lab-guide').innerText();
      guideChecked = guideText.includes('解题思路') && guideText.includes('面试延伸') && guideText.includes('常见坑');
      await page.waitForTimeout(250);
      await page.evaluate(() => {
        document.getElementById('lab-context-budget')?.scrollIntoView({ block: 'start' });
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(shots, 'lab-01-guide-1440.png') });
    }
    labResults.push({ chapter: id, title, starterFailed, passText });
  }
}

check(totalDiagrams === 15, 'all 15 diagrams render', String(totalDiagrams));
check(totalTables >= 6, 'comparison tables render', String(totalTables));
check(totalSections >= 90, 'chapter sections render', String(totalSections));
check(totalDeepDives === TOTAL_CHAPTERS, 'every chapter has deep-dive worked example, pitfalls and 3+ Q&A', String(totalDeepDives));
check(guideChecked, 'lab guide panel opens with approach, pitfalls and interview notes');
check(labResults.length === TOTAL_LABS, 'all 54 labs found and exercised', `found ${labResults.length}`);
const badLabs = labResults.filter((r) => !(r.starterFailed && r.passText.includes('全部通过')));
check(badLabs.length === 0, 'every lab: starter fails, solution passes 100%', JSON.stringify(badLabs.map((r) => `ch${r.chapter} ${r.title}`)));

// Deep-dive screenshot (chapter 5)
await page.evaluate(() => {
  window.location.hash = '#/chapter/5';
});
await page.waitForFunction(() => document.querySelector('.chapter-big-num')?.textContent?.trim() === '05');
await page.waitForTimeout(300);
await page.evaluate(() => document.getElementById('deepdive')?.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(350);
await page.locator('.dd-qa-item summary').first().click();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(shots, 'chapter-05-deepdive-1440.png') });

// Screenshots: client comparison chapter + gallery + lab
await page.evaluate(() => {
  window.location.hash = '#/chapter/18';
});
await page.waitForFunction(() => document.querySelector('.chapter-big-num')?.textContent?.trim() === '18');
await page.waitForTimeout(400);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(shots, 'chapter-18-1440.png') });

check((await page.locator('.cg-client').count()) === 4, 'client gallery has 4 clients');
const galleryImgs = page.locator('.cg-thumb img');
const galleryImgCount = await galleryImgs.count();
for (let i = 0; i < galleryImgCount; i += 1) {
  await galleryImgs.nth(i).scrollIntoViewIfNeeded();
  await page.waitForTimeout(180);
}
await page.waitForTimeout(500);
const galleryLoaded = await galleryImgs.evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0));
check(galleryImgCount >= 10 && galleryLoaded, 'all client screenshots load', `${galleryImgCount} images`);
await page.locator('.cg-client').first().scrollIntoViewIfNeeded();
await page.waitForTimeout(350);
await page.screenshot({ path: path.join(shots, 'chapter-18-gallery-1440.png') });
await page.locator('.cg-thumb').first().click();
await page.waitForSelector('.cg-lightbox');
await page.waitForTimeout(300);
const lightboxOk = await page.locator('.cg-lightbox img').evaluate((img) => img.complete && img.naturalWidth > 0);
check(lightboxOk, 'screenshot lightbox opens with image');
await page.screenshot({ path: path.join(shots, 'chapter-18-lightbox-1440.png') });
await page.keyboard.press('Escape');
await page.waitForTimeout(250);
check((await page.locator('.cg-lightbox').count()) === 0, 'lightbox closes on Escape');

await page.locator('.data-table').first().scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shots, 'chapter-18-table-1440.png') });
await page.evaluate(() => document.getElementById('lab-config-merge')?.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(350);
await page.screenshot({ path: path.join(shots, 'chapter-18-lab-1440.png') });

await page.evaluate(() => {
  window.location.hash = '#/chapter/9';
});
await page.waitForFunction(() => document.querySelector('.chapter-big-num')?.textContent?.trim() === '09');
await page.waitForTimeout(300);
await page.evaluate(() => window.scrollTo(0, 0));

// Progress persisted
const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), STORAGE_KEY);
check(Array.isArray(stored.completed) && stored.completed.length === TOTAL_CHAPTERS, 'progress: 20 chapters completed', JSON.stringify(stored.completed));
check(Array.isArray(stored.solved) && stored.solved.length === TOTAL_LABS, 'progress: 54 labs solved', String(stored.solved?.length));

// Chapter complete toggle
const toggleBtn = page.locator('.chapter-complete button');
check((await toggleBtn.innerText()).includes('已完成'), 'chapter complete button reflects state');
await toggleBtn.click();
await page.waitForTimeout(200);
check((await toggleBtn.innerText()).includes('完成本章'), 'chapter complete button toggles off');
await toggleBtn.click();
await page.waitForTimeout(200);

// TOC popover
const sectionCount = await page.locator('.chapter-section').count();
await page.locator('.topbar-btn').click();
await page.waitForSelector('.toc-pop');
check((await page.locator('.toc-pop-item').count()) === sectionCount + 1, 'TOC lists all sections + deep dive', `${await page.locator('.toc-pop-item').count()} / ${sectionCount + 1}`);
await page.locator('.toc-pop-item').nth(1).click();
await page.waitForTimeout(700);
check((await page.locator('.toc-pop').count()) === 0, 'TOC closes after jump');

// Reset modal
await page.locator('.side-reset').click();
await page.waitForSelector('.modal');
await page.screenshot({ path: path.join(shots, 'reset-modal-1440.png') });
await page.locator('.modal .btn-danger').click();
await page.waitForTimeout(300);
const afterReset = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), STORAGE_KEY);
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
const overflowMobileHome = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowMobileHome <= 1, 'mobile home has no horizontal overflow', `delta=${overflowMobileHome}`);

await mp.evaluate(() => {
  window.location.hash = '#/chapter/18';
});
await mp.waitForSelector('.chapter-head');
await mp.waitForTimeout(500);
await mp.evaluate(() => window.scrollTo(0, 0));
await mp.waitForTimeout(250);
await mp.screenshot({ path: path.join(shots, 'chapter-18-390.png') });
const overflowMobileChapter = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowMobileChapter <= 1, 'mobile chapter has no horizontal overflow', `delta=${overflowMobileChapter}`);

// Mobile sidebar drawer
await mp.locator('.topbar-menu').click();
await mp.waitForTimeout(450);
await mp.screenshot({ path: path.join(shots, 'mobile-drawer-390.png') });
check((await mp.locator('.sidebar.is-open').count()) === 1, 'mobile sidebar opens');
await mp.locator('.sidebar-backdrop').click({ position: { x: 350, y: 400 } });
await mp.waitForTimeout(350);

// Mobile lab
await mp.evaluate(() => {
  document.getElementById('lab-config-merge')?.scrollIntoView({ block: 'start' });
});
await mp.waitForTimeout(350);
await mp.screenshot({ path: path.join(shots, 'mobile-lab-390.png') });

// Reduced motion: hero stays at step 0 until user acts
const rm = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const rp = await rm.newPage();
await rp.goto(BASE, { waitUntil: 'networkidle' });
await rp.waitForTimeout(1500);
const activeStep = (await rp.locator('.hc-step.is-active .hc-index').innerText()).trim();
check(activeStep === '01', 'reduced motion disables hero autoplay', activeStep);

check(errors.length === 0, 'no browser console/page errors', errors.join(' | '));

await browser.close();
console.log(`\n${failed === 0 ? 'E2E OK' : `E2E FAILED (${failed})`}`);
if (failed) process.exit(1);
