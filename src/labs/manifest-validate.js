// @starter
// 客户端插件清单校验器：validateManifest(manifest) → { valid, errors }
// 清单字段：
//   name：必填，1~40 位，小写字母/数字/连字符，首尾必须是字母或数字
//   version：必填，严格 x.y.z 三段非负整数（不允许 v 前缀或预发布后缀）
//   entry：必填，非空字符串，以 .js 或 .mjs 结尾
//   permissions：必填对象，只允许键 tools / filesystem / network / shell：
//       tools：字符串数组，元素非空且不重复
//       filesystem：'read' | 'write' | 'none'
//       network / shell：boolean
//   hooks：可选字符串数组，元素只能来自 ['PreToolUse', 'PostToolUse', 'SessionStart', 'Stop']
//   skills：可选字符串数组，元素非空
//   description / author：可选字符串
//   顶层出现其他字段 → 错误 `未知字段: ${key}`
// errors 为字符串数组；每条错误都包含出错字段名或具体描述；无错误 valid 为 true。
function validateManifest(manifest) {
  // TODO
  return { valid: false, errors: ['尚未实现'] };
}

// @solution
const ALLOWED_TOP = new Set(['name', 'version', 'entry', 'permissions', 'hooks', 'skills', 'description', 'author']);
const ALLOWED_HOOKS = new Set(['PreToolUse', 'PostToolUse', 'SessionStart', 'Stop']);

function validateManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { valid: false, errors: ['清单必须是对象'] };
  }
  for (const key of Object.keys(manifest)) {
    if (!ALLOWED_TOP.has(key)) errors.push(`未知字段: ${key}`);
  }
  if (typeof manifest.name !== 'string' || !/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(manifest.name)) {
    errors.push('name 不合法');
  }
  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    errors.push('version 必须为 x.y.z 格式');
  }
  if (typeof manifest.entry !== 'string' || !/\.(m?js)$/.test(manifest.entry)) {
    errors.push('entry 必须是以 .js 或 .mjs 结尾的路径');
  }
  if (manifest.description !== undefined && typeof manifest.description !== 'string') errors.push('description 必须是字符串');
  if (manifest.author !== undefined && typeof manifest.author !== 'string') errors.push('author 必须是字符串');

  const perms = manifest.permissions;
  if (!perms || typeof perms !== 'object' || Array.isArray(perms)) {
    errors.push('permissions 必须是对象');
  } else {
    for (const key of Object.keys(perms)) {
      if (!['tools', 'filesystem', 'network', 'shell'].includes(key)) errors.push(`permissions 未知字段: ${key}`);
    }
    if (perms.tools !== undefined) {
      if (!Array.isArray(perms.tools)) {
        errors.push('permissions.tools 必须是数组');
      } else {
        const seen = new Set();
        for (const t of perms.tools) {
          if (typeof t !== 'string' || !t.trim()) errors.push('permissions.tools 包含空工具名');
          else if (seen.has(t)) errors.push(`permissions.tools 重复: ${t}`);
          else seen.add(t);
        }
      }
    }
    if (perms.filesystem !== undefined && !['read', 'write', 'none'].includes(perms.filesystem)) {
      errors.push('permissions.filesystem 必须是 read、write 或 none');
    }
    if (perms.network !== undefined && typeof perms.network !== 'boolean') errors.push('permissions.network 必须是布尔值');
    if (perms.shell !== undefined && typeof perms.shell !== 'boolean') errors.push('permissions.shell 必须是布尔值');
  }

  if (manifest.hooks !== undefined) {
    if (!Array.isArray(manifest.hooks)) {
      errors.push('hooks 必须是数组');
    } else {
      for (const h of manifest.hooks) if (!ALLOWED_HOOKS.has(h)) errors.push(`不允许的 hook: ${h}`);
    }
  }
  if (manifest.skills !== undefined) {
    if (!Array.isArray(manifest.skills) || manifest.skills.some((s) => typeof s !== 'string' || !s.trim())) {
      errors.push('skills 必须是非空字符串数组');
    }
  }
  return { valid: errors.length === 0, errors };
}

// @tests
const validManifest = {
  name: 'xiaohei-pet',
  version: '1.2.0',
  description: '桌面宠物插件',
  entry: 'dist/index.mjs',
  permissions: { tools: ['pet.say', 'pet.move'], filesystem: 'read', network: false, shell: false },
  hooks: ['PreToolUse', 'Stop'],
  skills: ['pet-care'],
};

await check('合法清单通过校验', () => {
  const r = validateManifest(validManifest);
  assertEqual(r.valid, true);
  assertEqual(r.errors.length, 0);
});

await check('最小合法清单', () => {
  const r = validateManifest({ name: 'a', version: '0.0.1', entry: 'index.js', permissions: {} });
  assertEqual(r.valid, true);
});

await check('name 与 version 校验', () => {
  const r = validateManifest({ ...validManifest, name: 'Bad_Name', version: 'v1.2' });
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('name')), '应报告 name');
  assert(r.errors.some((e) => e.includes('version')), '应报告 version');
});

await check('entry 与 permissions 校验', () => {
  const r = validateManifest({
    ...validManifest,
    entry: 'index.ts',
    permissions: { tools: ['a', 'a', ''], filesystem: 'execute', network: 'yes', shell: 1, extra: true },
  });
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('entry')), '应报告 entry');
  assert(r.errors.some((e) => e.includes('重复: a')), '应报告重复工具');
  assert(r.errors.some((e) => e.includes('空工具名')), '应报告空工具名');
  assert(r.errors.some((e) => e.includes('filesystem')), '应报告 filesystem');
  assert(r.errors.some((e) => e.includes('network')), '应报告 network');
  assert(r.errors.some((e) => e.includes('shell')), '应报告 shell');
  assert(r.errors.some((e) => e.includes('permissions 未知字段')), '应报告权限未知字段');
});

await check('hooks 白名单与未知顶层字段', () => {
  const r = validateManifest({ ...validManifest, hooks: ['PreToolUse', 'OnPublish'], owner: 'someone' });
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('OnPublish')), '应报告非法 hook');
  assert(r.errors.some((e) => e.includes('未知字段: owner')), '应报告未知顶层字段');
});

await check('缺少 permissions 或空工具名', () => {
  const { permissions, ...rest } = validManifest;
  void permissions;
  const r = validateManifest({ ...rest, permissions: null });
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('permissions')), '应报告 permissions');
  const badSkills = validateManifest({ ...validManifest, skills: ['ok', ''] });
  assertEqual(badSkills.valid, false);
  assert(badSkills.errors.some((e) => e.includes('skills')), '应报告 skills');
});
