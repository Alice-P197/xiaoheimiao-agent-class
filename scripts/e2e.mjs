// End-to-end check with system Chrome/Edge: navigation, all 54 labs, mobile layout, screenshots.
import fs from 'node:fs';
import http from 'node:http';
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

// Local OpenAI-compatible mock used only when BASE_URL points to a local preview
// (HTTPS pages cannot call http://127.0.0.1). Lets E2E verify the full BYOK path
// without any real API key: streaming, tool calls, approval, usage and CORS.
function startMockModel() {
  const requests = [];
  const server = http.createServer((req, res) => {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'content-type, authorization',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      res.end();
      return;
    }
    let raw = '';
    req.on('data', (c) => {
      raw += c;
    });
    req.on('end', () => {
      try {
        if ((req.headers.authorization || '') !== 'Bearer test-key-local') {
          res.writeHead(401, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: { message: 'Incorrect API key provided: the key you passed is invalid.' } }));
          return;
        }
        const body = JSON.parse(raw || '{}');
        requests.push({
          auth: req.headers.authorization || '',
          stream: Boolean(body.stream),
          model: body.model,
          toolCount: (body.tools || []).length,
        });
        const messages = Array.isArray(body.messages) ? body.messages : [];
        const toolMsgs = messages.filter((m) => m.role === 'tool');
        const lastUser = [...messages].reverse().find((m) => m.role === 'user');
        const userText = lastUser ? String(lastUser.content || '') : '';
        let content = '';
        let toolCall = null;
        const usage = { prompt_tokens: 120, completion_tokens: 18, total_tokens: 138 };
        if (toolMsgs.length === 0) {
          const m = userText.match(/[A-Za-z]-\d{3,}/);
          const orderId = m ? m[0].toUpperCase() : 'A-1042';
          toolCall = { name: 'lookup_order', args: { orderId } };
        } else if (toolMsgs.length === 1) {
          const order = JSON.parse(toolMsgs[0].content);
          toolCall = { name: 'check_policy', args: { category: order.category, days: order.days } };
        } else if (toolMsgs.length === 2) {
          const order = JSON.parse(toolMsgs[0].content);
          toolCall = { name: 'create_refund', args: { orderId: order.orderId, amount: order.amount, reason: '七天无理由' } };
        } else {
          const contents = toolMsgs.map((m) => m.content);
          const refund = [...contents].reverse().find((c) => c.includes('refundId'));
          if (refund) {
            const r = JSON.parse(refund);
            content = `已为订单 ${r.orderId} 创建退款单（单号 ${r.refundId}，金额 ${r.amount} 元）。审核通过后预计 3 个工作日内原路退回，请留意短信通知。`;
          } else if (contents.some((c) => c.includes('未产生任何写入'))) {
            content = '已取消退款申请，没有创建任何退款单，订单 A-1042 保持「已签收」状态。';
          } else {
            content = '暂时无法办理退款，请核对订单信息。';
          }
        }
        const callId = `call_mock_${toolMsgs.length + 1}`;
        if (body.stream) {
          res.writeHead(200, { ...cors, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
          const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
          if (toolCall) {
            send({ choices: [{ delta: { role: 'assistant', tool_calls: [{ index: 0, id: callId, type: 'function', function: { name: toolCall.name, arguments: '' } }] } }] });
            const argsStr = JSON.stringify(toolCall.args);
            const mid = Math.ceil(argsStr.length / 2);
            send({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: argsStr.slice(0, mid) } }] } }] });
            send({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: argsStr.slice(mid) } }] } }] });
            send({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] });
          } else {
            const mid = Math.ceil(content.length / 2);
            send({ choices: [{ delta: { content: content.slice(0, mid) } }] });
            send({ choices: [{ delta: { content: content.slice(mid) } }] });
            send({ choices: [{ delta: {}, finish_reason: 'stop' }] });
          }
          send({ choices: [], usage });
          res.write('data: [DONE]\n\n');
          res.end();
        } else {
          const message = { role: 'assistant', content: content || null };
          if (toolCall) {
            message.tool_calls = [{ id: callId, type: 'function', function: { name: toolCall.name, arguments: JSON.stringify(toolCall.args) } }];
          }
          res.writeHead(200, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ id: 'mock', choices: [{ message, finish_reason: toolCall ? 'tool_calls' : 'stop' }], usage }));
        }
      } catch (err) {
        res.writeHead(500, cors);
        res.end(JSON.stringify({ error: { message: String(err && err.message ? err.message : err) } }));
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, requests }));
  });
}

const errors = [];
let expectAuthError = false;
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
  if (msg.type() !== 'error') return;
  // The BYOK wrong-key test intentionally triggers a 401 response; Chrome logs it as a console error.
  if (expectAuthError && msg.text().includes('401')) return;
  errors.push(`console: ${msg.text()}`);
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
check(
  (await page.locator('.home-studio').count()) === 1 && (await page.locator('.home-studio a[href="#/studio"]').count()) >= 1,
  'home has project studio banner'
);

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
let totalCodeExamples = 0;
const badExamples = [];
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

  const ce = page.locator('#code-examples');
  const ceCards = await ce.locator('.ce-card').count();
  const ceLangs = (await ce.locator('.ce-lang').allInnerTexts()).map((s) => s.trim());
  const ceOutputs = await ce.locator('.ce-output pre').allInnerTexts();
  const ceWalk = await ce.locator('.ce-walk li').count();
  const ceTakeaway = (await ce.locator('.ce-takeaway').count()) === 1 ? (await ce.locator('.ce-takeaway').innerText()).trim().length : 0;
  const ceOk =
    (await ce.count()) === 1 &&
    ceCards === 2 &&
    ceLangs.join(',') === 'Python,JavaScript' &&
    ceOutputs.length === 2 &&
    ceOutputs.every((o) => o.trim().length > 20 && !o.includes('无输出')) &&
    ceWalk >= 3 &&
    ceTakeaway > 20;
  if (ceOk) totalCodeExamples += 1;
  else badExamples.push({ id, ceCards, ceLangs: ceLangs.join(','), lens: ceOutputs.map((o) => o.trim().length), ceWalk, ceTakeaway });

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
check(
  totalCodeExamples === TOTAL_CHAPTERS,
  'every chapter has Python + JavaScript examples with real non-empty outputs, walkthrough and takeaway',
  `${totalCodeExamples}/${TOTAL_CHAPTERS} ${JSON.stringify(badExamples)}`
);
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

// Dual-language code examples screenshot (chapter 5)
await page.evaluate(() => document.getElementById('code-examples')?.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(350);
await page.screenshot({ path: path.join(shots, 'chapter-05-examples-1440.png') });

// Online dual-stack execution: Python (Pyodide in browser) + JavaScript in chapter 1, async Python in chapter 4
await page.evaluate(() => {
  window.location.hash = '#/chapter/1';
});
await page.waitForFunction(() => document.querySelector('.chapter-big-num')?.textContent?.trim() === '01');
await page.waitForSelector('#code-examples .ce-card--python .ce-run');
await page.evaluate(() => document.getElementById('code-examples')?.scrollIntoView({ block: 'start' }));
const pyCard = page.locator('.ce-card--python');
const jsCard = page.locator('.ce-card--javascript');
await pyCard.locator('.ce-run').click();
await pyCard.locator('.ce-output-hint.is-pass').waitFor({ timeout: 160000 });
const pyOut1 = await pyCard.locator('.ce-output pre').first().innerText();
check(pyOut1.trim().length > 20, 'chapter 1: Python example runs online in the browser (Pyodide)', pyOut1.split('\n')[0]);
check((await pyCard.locator('.ce-output-hint').innerText()).includes('与参考输出一致'), 'chapter 1: Python run output matches the verified reference');
await jsCard.locator('.ce-run').click();
await jsCard.locator('.ce-output-hint.is-pass').waitFor({ timeout: 20000 });
check((await jsCard.locator('.ce-output-hint').innerText()).includes('与参考输出一致'), 'chapter 1: JavaScript example runs online and matches the verified reference');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shots, 'chapter-01-examples-run-1440.png') });

await page.evaluate(() => {
  window.location.hash = '#/chapter/4';
});
await page.waitForFunction(() => document.querySelector('.chapter-big-num')?.textContent?.trim() === '04');
await page.waitForSelector('#code-examples .ce-card--python .ce-run');
const pyCard4 = page.locator('.ce-card--python');
await pyCard4.locator('.ce-run').click();
await pyCard4.locator('.ce-output-hint.is-pass').waitFor({ timeout: 40000 });
const pyOut4 = await pyCard4.locator('.ce-output pre').first().innerText();
check(
  pyOut4.includes('lookup_order=delivered') && pyOut4.includes('check_policy eligible=true'),
  'chapter 4: Python asyncio example runs online (Pyodide) and matches reference',
  pyOut4.replace(/\s+/g, ' ').slice(0, 90)
);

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
const tocTexts = await page.locator('.toc-pop-item').allInnerTexts();
check(
  (await page.locator('.toc-pop-item').count()) === sectionCount + 2 &&
    tocTexts.some((t) => t.includes('双语言代码实战')) &&
    tocTexts.some((t) => t.includes('深度精讲')),
  'TOC lists all sections + dual-language examples + deep dive',
  `${await page.locator('.toc-pop-item').count()} / ${sectionCount + 2}`
);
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

// Project studio + live workbench demo
await page.evaluate(() => {
  window.location.hash = '#/studio';
});
await page.waitForSelector('.wb');
await page.waitForTimeout(450);
check((await page.locator('.studio-hero h1').innerText()).includes('小黑喵 Agent 工作台'), 'studio hero renders');
check((await page.locator('.ms-card').count()) === 20, 'studio lists 20 milestones', String(await page.locator('.ms-card').count()));
check((await page.locator('.ms-card.is-done').count()) === 0, 'milestones start locked after progress reset');
check((await page.locator('.wb-policy-panel li').count()) === 5, 'workbench lists 5 tools with policies');
check((await page.locator('.wb-trace-empty').count()) === 1, 'workbench trace starts empty');
check(
  (await page.locator('.byok').count()) === 1 && (await page.locator('.byok-field').count()) === 4,
  'studio has BYOK settings panel with provider, base URL, model and key fields'
);
check(
  (await page.locator('.studio-stacks .stack-card').count()) === 2 && (await page.locator('.studio-route li').count()) === 4,
  'studio explains Python and JavaScript stacks with a 4-step route'
);
check(
  (await page.locator('.cap').count()) === 1 && (await page.locator('.cap-tab').count()) === 2,
  'studio has dual-stack capstone workspace'
);
await page.screenshot({ path: path.join(shots, 'studio-1440.png') });
await page.screenshot({ path: path.join(shots, 'studio-1440-full.png'), fullPage: true });

// 1) refund flow approved
await page.locator('.wb-quick-btn').first().click();
await page.waitForSelector('.wb-approval', { timeout: 12000 });
const approvalText = await page.locator('.wb-approval').innerText();
check(approvalText.includes('create_refund') && approvalText.includes('生效写入'), 'workbench asks for approval before create_refund');
const traceBefore = await page.locator('.wb-trace-item').count();
check(traceBefore >= 4, 'workbench trace records tool calls and permission decisions before approval', String(traceBefore));
await page.screenshot({ path: path.join(shots, 'studio-workbench-approval-1440.png') });
await page.locator('.wb-approval .btn-primary').click();
await page.waitForSelector('.wb-achievement', { timeout: 12000 });
await page.waitForTimeout(300);
const chatApproved = await page.locator('.wb-messages').innerText();
check(chatApproved.includes('创建退款单') && chatApproved.includes('R-1042'), 'approved run creates refund R-1042 and reports it');
const traceApproved = (await page.locator('.wb-trace-item').allInnerTexts()).join('\n');
check(traceApproved.includes('用户已允许执行') && traceApproved.includes('R-1042'), 'trace records approval and tool observation');
const budgetText = await page.locator('.wb-budget-foot').innerText();
check(/\$0\.(?!0000)\d{4}/.test(budgetText), 'workbench usage updates tokens, turns and cost', budgetText.replace(/\s+/g, ' '));
check((await page.locator('.wb-status').innerText()).includes('已完成'), 'workbench status ends as done');
check((await page.evaluate(() => localStorage.getItem('xiaoheimiao-workbench-ran-v1'))) === '1', 'workbench records that a run completed');
await page.screenshot({ path: path.join(shots, 'studio-workbench-done-1440.png') });

// 2) refund flow denied -> no write
await page.locator('.wb-new').click();
await page.waitForTimeout(200);
await page.locator('.wb-quick-btn').first().click();
await page.waitForSelector('.wb-approval', { timeout: 12000 });
await page.locator('.wb-approval .wb-deny').click();
await page.waitForSelector('.wb-achievement', { timeout: 12000 });
await page.waitForTimeout(250);
const chatDenied = await page.locator('.wb-messages').innerText();
const traceDenied = (await page.locator('.wb-trace-item').allInnerTexts()).join('\n');
check(chatDenied.includes('已取消退款申请') && chatDenied.includes('保持「已签收」'), 'denied run writes nothing and explains that');
check(traceDenied.includes('用户拒绝执行') && traceDenied.includes('未创建退款单'), 'denied run traces rejection and skipped write');
check((await page.locator('.wb-session').count()) === 2, 'workbench sessions are isolated', String(await page.locator('.wb-session').count()));
check((await page.locator('.wb-achievement').count()) === 1, 'only the active session shows its result');

// 3) calculator quick prompt
await page.locator('.wb-new').click();
await page.waitForTimeout(200);
await page.locator('.wb-quick-btn').nth(1).click();
await page.waitForSelector('.wb-achievement', { timeout: 12000 });
await page.waitForTimeout(250);
const chatCalc = await page.locator('.wb-messages').innerText();
check(chatCalc.includes('515.2'), 'calculator prompt computes 199 + 249 plus 15% = 515.2', chatCalc.replace(/\s+/g, ' ').slice(-90));

// 4) KB quick prompt
await page.locator('.wb-new').click();
await page.waitForTimeout(200);
await page.locator('.wb-quick-btn').nth(2).click();
await page.waitForSelector('.wb-achievement', { timeout: 12000 });
await page.waitForTimeout(250);
const chatKb = await page.locator('.wb-messages').innerText();
check(chatKb.includes('《退款规则》') && chatKb.includes('7 个工作日内原路退回'), 'KB prompt cites the refund-time policy');

// 5) Capstone: Python & JavaScript kernels run offline in the browser and produce identical output
const cap = page.locator('.cap');
await cap.scrollIntoViewIfNeeded();
check(await cap.locator('.cap-run-live').isDisabled(), 'capstone live run is disabled before BYOK is configured');
await cap.locator('.cap-run-offline').click();
await cap.locator('.cap-status.is-pass').waitFor({ timeout: 160000 });
const capPyOut = await cap.locator('.cap-console pre').innerText();
check(
  capPyOut.includes('[mode] 离线自测') &&
    capPyOut.includes('[approval] create_refund') &&
    capPyOut.includes('[final] 已为订单 A-1042 创建退款单') &&
    capPyOut.includes('[usage] turns=4 tokens=1024'),
  'capstone Python kernel passes offline self-test in the browser',
  capPyOut.split('\n').slice(-2).join(' | ')
);
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shots, 'studio-capstone-python-1440.png') });
await cap.locator('.cap-tab--javascript').click();
await cap.locator('.cap-run-offline').click();
await cap.locator('.cap-status.is-pass').waitFor({ timeout: 20000 });
const capJsOut = await cap.locator('.cap-console pre').innerText();
check(capJsOut === capPyOut, 'capstone JavaScript kernel output is identical to Python');
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(shots, 'studio-capstone-js-1440.png') });

// 6) BYOK against a local mock endpoint (local preview only: HTTPS pages cannot call http://127.0.0.1)
if (/^http:\/\/(localhost|127\.0\.0\.1)/.test(BASE)) {
  const mock = await startMockModel();
  const baseUrl = `http://127.0.0.1:${mock.port}/v1`;
  const byok = page.locator('.byok');
  await byok.scrollIntoViewIfNeeded();
  await page.locator('.byok-switch').click();
  await byok.locator('select').selectOption('custom');
  const fields = byok.locator('.byok-field input');
  await fields.nth(0).fill(baseUrl);
  await fields.nth(1).fill('mock-agent');
  await fields.nth(2).fill('wrong-key-test');
  await page.waitForTimeout(300);

  // wrong key -> clear error in chat + trace, no approval, status becomes error
  const wb = page.locator('.wb');
  await wb.scrollIntoViewIfNeeded();
  expectAuthError = true;
  await wb.locator('.wb-new').click();
  await page.waitForTimeout(200);
  await wb.locator('.wb-quick-btn').first().click();
  await wb.locator('.wb-status.is-error').waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);
  expectAuthError = false;
  const wrongKeyChat = await wb.locator('.wb-messages').innerText();
  check(
    wrongKeyChat.includes('调用模型失败') && wrongKeyChat.includes('401') && wrongKeyChat.includes('API Key 无效或已过期') && (await wb.locator('.wb-approval').count()) === 0,
    'BYOK workbench: invalid key surfaces a clear 401 error without executing tools',
    wrongKeyChat.replace(/\s+/g, ' ').slice(-110)
  );
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, 'studio-byok-error-1440.png') });

  await fields.nth(2).fill('test-key-local');
  await page.waitForTimeout(300);
  check((await byok.locator('.byok-status').innerText()).includes('已启用'), 'BYOK settings accept base URL, model and key');
  check((await page.locator('.wb-mode').innerText()).includes('BYOK · mock-agent'), 'workbench switches to BYOK real-model mode');
  const storedByok = await page.evaluate(() => JSON.parse(localStorage.getItem('xiaoheimiao-byok-v1') || '{}'));
  check(
    storedByok.apiKey === 'test-key-local' && storedByok.baseUrl === baseUrl && storedByok.enabled === true,
    'BYOK settings persist in browser localStorage only'
  );
  await page.screenshot({ path: path.join(shots, 'studio-byok-enabled-1440.png') });

  await wb.locator('.wb-new').click();
  await page.waitForTimeout(200);
  await wb.locator('.wb-quick-btn').first().click();
  await wb.locator('.wb-approval').waitFor({ timeout: 20000 });
  await wb.locator('.wb-approval .btn-primary').click();
  await wb.locator('.wb-achievement').waitFor({ timeout: 20000 });
  await page.waitForTimeout(300);
  const byokChat = await wb.locator('.wb-messages').innerText();
  const byokTrace = (await wb.locator('.wb-trace-item').allInnerTexts()).join('\n');
  check(
    byokChat.includes('R-1042') && byokChat.includes('审核通过后预计 3 个工作日内原路退回'),
    'BYOK workbench: real model loop calls tools, asks approval and reports refund R-1042'
  );
  check(
    byokTrace.includes('BYOK 直连：mock-agent') && byokTrace.includes('第 1 轮：请求模型决策') && byokTrace.includes('用户已允许执行'),
    'BYOK workbench: trace shows model turns and approval'
  );
  check(
    (await wb.locator('.wb-budget-foot').innerText()).includes('费用以服务商账单为准'),
    'BYOK workbench: unknown model pricing falls back to provider billing note'
  );
  check(
    mock.requests.some((r) => r.auth === 'Bearer test-key-local' && r.model === 'mock-agent' && r.stream && r.toolCount === 5),
    'BYOK workbench: browser sent streaming request with the user key to the configured endpoint'
  );
  check(mock.requests.filter((r) => r.stream).length >= 4, 'BYOK workbench: one streaming request per model turn', String(mock.requests.filter((r) => r.stream).length));
  await page.screenshot({ path: path.join(shots, 'studio-byok-workbench-1440.png') });

  // capstone Python live run (approval allowed)
  await cap.scrollIntoViewIfNeeded();
  await cap.locator('.cap-tab--python').click();
  await page.waitForTimeout(150);
  const beforeLive = mock.requests.length;
  await cap.locator('.cap-run-live').click();
  await cap.locator('.cap-status.is-pass').waitFor({ timeout: 60000 });
  const capPyLive = await cap.locator('.cap-console pre').innerText();
  check(
    capPyLive.includes('[mode] BYOK mock-agent') && capPyLive.includes('[final] 已为订单 A-1042 创建退款单'),
    'capstone Python kernel calls the real model with BYOK in the browser'
  );
  check(
    mock.requests.length - beforeLive >= 4 && mock.requests.slice(beforeLive).every((r) => !r.stream && r.auth === 'Bearer test-key-local'),
    'capstone Python BYOK: non-stream tool loop with the user key',
    String(mock.requests.length - beforeLive)
  );
  await page.screenshot({ path: path.join(shots, 'studio-capstone-python-byok-1440.png') });

  // capstone JavaScript live run with approval denied
  await cap.locator('.cap-tab--javascript').click();
  await cap.locator('.cap-check input').uncheck();
  const beforeJs = mock.requests.length;
  await cap.locator('.cap-run-live').click();
  await cap.locator('.cap-status.is-pass').waitFor({ timeout: 30000 });
  const capJsLive = await cap.locator('.cap-console pre').innerText();
  check(
    capJsLive.includes('[mode] BYOK mock-agent') && capJsLive.includes('→ 已拒绝') && capJsLive.includes('[final] 已取消退款申请'),
    'capstone JavaScript kernel honors denied approval via BYOK'
  );
  check(mock.requests.length - beforeJs >= 4, 'capstone JavaScript BYOK: tool loop completed', String(mock.requests.length - beforeJs));

  // clear key -> back to demo engine, key removed from storage
  await byok.scrollIntoViewIfNeeded();
  await byok.locator('.byok-clear').click();
  await page.waitForTimeout(300);
  const cleared = await page.evaluate(() => ({
    local: localStorage.getItem('xiaoheimiao-byok-v1'),
    session: sessionStorage.getItem('xiaoheimiao-byok-session-v1'),
  }));
  check(cleared.local === null && cleared.session === null, 'clearing the key removes it from browser storage');
  check(
    (await byok.locator('input[type="password"]').inputValue()) === '' &&
      (await page.locator('.wb-mode').innerText()).includes('内置演示引擎'),
    'after clearing, workbench falls back to the demo engine'
  );
  check(await cap.locator('.cap-run-live').isDisabled(), 'after clearing, capstone live run is disabled again');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, 'studio-clean-1440.png') });
  await new Promise((resolve) => mock.server.close(resolve));
}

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

// Mobile lab console summary (no "暂无输出")
await mp.evaluate(() => {
  window.location.hash = '#/chapter/1';
});
await mp.waitForSelector('.lab');
await mp.waitForTimeout(300);
const firstLabMobile = mp.locator('.lab').first();
await firstLabMobile.locator('.btn-run').click();
await firstLabMobile.locator('.checks-summary, .run-error').waitFor({ timeout: 9000 });
await firstLabMobile.locator('.tab').nth(1).click();
await mp.waitForTimeout(200);
const consoleText = await firstLabMobile.locator('.console').innerText();
check(
  consoleText.includes('运行完成') && consoleText.includes('断言') && !consoleText.includes('暂无输出'),
  'lab console tab shows run summary and check details instead of an empty state',
  consoleText.replace(/\s+/g, ' ').slice(0, 90)
);

// Mobile home studio banner + studio page + workbench interaction
await mp.evaluate(() => {
  window.location.hash = '#/';
});
await mp.waitForSelector('.home-studio');
await mp.waitForTimeout(400);
const overflowHomeBanner = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowHomeBanner <= 1, 'mobile home with studio banner has no horizontal overflow', `delta=${overflowHomeBanner}`);

await mp.evaluate(() => {
  window.location.hash = '#/studio';
});
await mp.waitForSelector('.wb');
await mp.waitForTimeout(450);
const overflowStudio = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowStudio <= 1, 'mobile studio has no horizontal overflow', `delta=${overflowStudio}`);
check(
  (await mp.locator('.byok').count()) === 1 && (await mp.locator('.cap').count()) === 1 && (await mp.locator('.studio-stacks .stack-card').count()) === 2,
  'mobile studio shows BYOK panel, stack cards and capstone workspace'
);
await mp.screenshot({ path: path.join(shots, 'studio-390.png') });
await mp.evaluate(() => document.querySelector('.cap')?.scrollIntoView({ block: 'start' }));
await mp.waitForTimeout(350);
await mp.screenshot({ path: path.join(shots, 'studio-capstone-390.png') });
await mp.evaluate(() => document.getElementById('workbench')?.scrollIntoView({ block: 'start' }));
await mp.waitForTimeout(350);
await mp.screenshot({ path: path.join(shots, 'studio-workbench-390.png') });
await mp.locator('.wb-quick-btn').first().click();
await mp.waitForSelector('.wb-approval', { timeout: 12000 });
await mp.evaluate(() => document.querySelector('.wb-approval')?.scrollIntoView({ block: 'center' }));
await mp.waitForTimeout(250);
await mp.screenshot({ path: path.join(shots, 'studio-workbench-approval-390.png') });
await mp.locator('.wb-approval .btn-primary').click();
await mp.waitForSelector('.wb-achievement', { timeout: 12000 });
await mp.waitForTimeout(300);
const overflowStudioDone = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflowStudioDone <= 1, 'mobile workbench after run has no horizontal overflow', `delta=${overflowStudioDone}`);
check((await mp.locator('.wb-messages').innerText()).includes('R-1042'), 'mobile workbench completes approved refund flow');
await mp.evaluate(() => document.querySelector('.wb-achievement')?.scrollIntoView({ block: 'center' }));
await mp.waitForTimeout(250);
await mp.screenshot({ path: path.join(shots, 'studio-workbench-done-390.png') });

// Mobile menu includes studio link
await mp.locator('.topbar-menu').click();
await mp.waitForTimeout(400);
check((await mp.locator('.side-studio').count()) === 1 && (await mp.locator('.side-studio.is-active').count()) === 1, 'mobile sidebar shows active studio entry');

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
