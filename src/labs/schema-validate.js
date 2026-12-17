// @starter
// JSON Schema 子集校验器：validateSchema(value, schema) → { valid, errors }
// 需要支持：
// - type: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null'，或类型数组
// - required: string[]（仅对象）
// - properties: { [key]: schema }（仅对象）
// - additionalProperties: false（仅对象，出现未声明字段时报错）
// - enum: 允许值列表
// - minimum / maximum（数字）
// - minLength（字符串）
// - items（数组元素 schema）
// errors 是字符串数组，每条包含出错路径，例如 'user.age: 应为 integer'、'items[1]: 缺少必填字段 id'
// 路径根用 '$' 表示；无错误时 errors 为空且 valid 为 true。
function validateSchema(value, schema) {
  // TODO
  return { valid: false, errors: ['尚未实现'] };
}

// @solution
function typeMatches(value, type) {
  switch (type) {
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    case 'array':
      return Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return Number.isInteger(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'null':
      return value === null;
    default:
      return true;
  }
}

function validateSchema(value, schema = {}) {
  const errors = [];
  const check = (val, sch, path) => {
    if (!sch || typeof sch !== 'object') return;
    if (sch.type != null) {
      const types = Array.isArray(sch.type) ? sch.type : [sch.type];
      if (!types.some((t) => typeMatches(val, t))) {
        errors.push(`${path}: 应为 ${types.join(' | ')}`);
        return;
      }
    }
    if (Array.isArray(sch.enum) && !sch.enum.includes(val)) {
      errors.push(`${path}: 不在允许值 ${JSON.stringify(sch.enum)} 中`);
    }
    if (typeof val === 'number') {
      if (sch.minimum != null && val < sch.minimum) errors.push(`${path}: 不能小于 ${sch.minimum}`);
      if (sch.maximum != null && val > sch.maximum) errors.push(`${path}: 不能大于 ${sch.maximum}`);
    }
    if (typeof val === 'string' && sch.minLength != null && val.length < sch.minLength) {
      errors.push(`${path}: 长度不能小于 ${sch.minLength}`);
    }
    if (Array.isArray(val) && sch.items) {
      val.forEach((item, i) => check(item, sch.items, `${path}[${i}]`));
    }
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      for (const key of sch.required ?? []) {
        if (!(key in val) || val[key] === undefined) errors.push(`${path}: 缺少必填字段 ${key}`);
      }
      const props = sch.properties ?? {};
      for (const [key, sub] of Object.entries(props)) {
        if (key in val && val[key] !== undefined) check(val[key], sub, path === '$' ? key : `${path}.${key}`);
      }
      if (sch.additionalProperties === false) {
        for (const key of Object.keys(val)) {
          if (!(key in props)) errors.push(`${path}: 不允许的额外字段 ${key}`);
        }
      }
    }
  };
  check(value, schema, '$');
  return { valid: errors.length === 0, errors };
}

// @tests
const userSchema = {
  type: 'object',
  required: ['name', 'age'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 2 },
    age: { type: 'integer', minimum: 0, maximum: 150 },
    role: { enum: ['admin', 'member'] },
    nickname: { type: ['string', 'null'] },
    tags: { type: 'array', items: { type: 'string', minLength: 1 } },
  },
};

await check('合法对象通过校验', () => {
  const r = validateSchema({ name: '小黑', age: 3, role: 'member', nickname: null, tags: ['cat', 'agent'] }, userSchema);
  assertEqual(r.valid, true);
  assertEqual(r.errors.length, 0);
});

await check('缺少必填字段时报告路径与字段名', () => {
  const r = validateSchema({ name: '小黑' }, userSchema);
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('age')), '错误应提到 age');
});

await check('整数、范围、枚举与字符串长度', () => {
  const r = validateSchema({ name: 'x', age: 1.5, role: 'owner' }, userSchema);
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('age') && e.includes('integer')), 'age 应为 integer');
  assert(r.errors.some((e) => e.includes('role')), 'role 应命中 enum 错误');
  assert(r.errors.some((e) => e.includes('name') && e.includes('长度')), 'name 应命中 minLength');
});

await check('additionalProperties: false 拒绝未声明字段', () => {
  const r = validateSchema({ name: '小黑', age: 3, admin: true }, userSchema);
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('admin')), '应报告额外字段 admin');
});

await check('嵌套数组路径使用下标', () => {
  const r = validateSchema({ name: '小黑', age: 3, tags: ['ok', ''] }, userSchema);
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('tags[1]')), '应包含 tags[1] 路径');
});

await check('类型联合与嵌套对象校验', () => {
  const nested = {
    type: 'object',
    required: ['user'],
    properties: {
      user: { type: 'object', required: ['id'], properties: { id: { type: 'integer' }, meta: { type: 'array', items: { type: 'object', required: ['k'] } } } },
    },
  };
  const r = validateSchema({ user: { id: 'u1', meta: [{ k: 'a' }, {}] } }, nested);
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('user.id')), '应报告 user.id');
  assert(r.errors.some((e) => e.includes('user.meta[1]') && e.includes('k')), '应报告 user.meta[1] 缺少 k');
});
