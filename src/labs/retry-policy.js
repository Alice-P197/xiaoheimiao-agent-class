// @starter
// 重试决策器：判断一次失败后是否重试，以及等待多久。
// error: { status?, code?, message?, retryable?, retryAfterMs? }
// policy: { maxAttempts = 3, baseDelayMs = 200, maxDelayMs = 2000,
//           retryableStatuses = [429, 500, 502, 503, 504] }
// attempt 是刚刚失败的那次尝试（从 1 开始）。
// 返回 { retry, delayMs, reason }
// 规则：
// 1. attempt >= maxAttempts → 不重试，reason 'attempts_exhausted'
// 2. 可重试判断：有 status 时看是否在 retryableStatuses；没有 status 时看 error.retryable === true
//    否则不重试，reason 'not_retryable'
// 3. delayMs：
//    - 有 retryAfterMs 时：Math.min(Math.max(0, retryAfterMs), maxDelayMs)
//    - 否则 raw = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1))
//      equal jitter：delay = Math.round(raw / 2 + random * raw / 2)，random ∈ [0,1)（默认 0.5）
// 4. 可重试时 reason 'retry'
function planRetry(error, attempt, policy = {}, random = 0.5) {
  // TODO
  return { retry: false, delayMs: 0, reason: 'not_retryable' };
}

// @solution
function planRetry(error, attempt, policy = {}, random = 0.5) {
  const {
    maxAttempts = 3,
    baseDelayMs = 200,
    maxDelayMs = 2000,
    retryableStatuses = [429, 500, 502, 503, 504],
  } = policy;

  if (attempt >= maxAttempts) return { retry: false, delayMs: 0, reason: 'attempts_exhausted' };

  const err = error || {};
  const retryable = err.status != null ? retryableStatuses.includes(err.status) : err.retryable === true;
  if (!retryable) return { retry: false, delayMs: 0, reason: 'not_retryable' };

  let delayMs;
  if (err.retryAfterMs != null) {
    delayMs = Math.min(Math.max(0, err.retryAfterMs), maxDelayMs);
  } else {
    const raw = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
    delayMs = Math.round((raw / 2) + random * (raw / 2));
  }
  return { retry: true, delayMs, reason: 'retry' };
}

// @tests
const policy = { maxAttempts: 3, baseDelayMs: 200, maxDelayMs: 1000, retryableStatuses: [429, 500, 503] };

await check('429 与 5xx 可重试，400 不可重试', () => {
  assertEqual(planRetry({ status: 429 }, 1, policy).retry, true);
  assertEqual(planRetry({ status: 503 }, 1, policy).retry, true);
  const bad = planRetry({ status: 400, message: 'bad request' }, 1, policy);
  assertEqual(bad.retry, false);
  assertEqual(bad.reason, 'not_retryable');
  assertEqual(bad.delayMs, 0);
});

await check('没有 status 时依据 retryable 标志', () => {
  assertEqual(planRetry({ retryable: true, message: 'socket hang up' }, 1, policy).retry, true);
  assertEqual(planRetry({ message: 'unknown' }, 1, policy).retry, false);
});

await check('达到最大尝试次数后停止', () => {
  const r = planRetry({ status: 500 }, 3, policy);
  assertEqual(r.retry, false);
  assertEqual(r.reason, 'attempts_exhausted');
});

await check('指数退避 + equal jitter 计算正确', () => {
  const r1 = planRetry({ status: 500 }, 1, policy, 0);
  assertEqual(r1.delayMs, 100);
  const r1b = planRetry({ status: 500 }, 1, policy, 0.5);
  assertEqual(r1b.delayMs, 150);
  const r2 = planRetry({ status: 500 }, 2, policy, 0);
  assertEqual(r2.delayMs, 200);
  const r3 = planRetry({ status: 500 }, 3, { ...policy, maxAttempts: 5 }, 1);
  assertEqual(r3.delayMs, 800);
});

await check('延迟不超过 maxDelayMs', () => {
  const r = planRetry({ status: 500 }, 6, { ...policy, maxAttempts: 10 }, 1);
  assertEqual(r.delayMs, 1000);
});

await check('retryAfterMs 优先并被裁剪', () => {
  assertEqual(planRetry({ status: 429, retryAfterMs: 1500 }, 1, policy).delayMs, 1000);
  assertEqual(planRetry({ status: 429, retryAfterMs: 300 }, 1, policy).delayMs, 300);
  assertEqual(planRetry({ status: 429, retryAfterMs: -5 }, 1, policy).delayMs, 0);
});
