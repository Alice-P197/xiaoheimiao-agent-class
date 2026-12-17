const policy = [
  { tool: 'read_file', pattern: 'src/**', effect: 'allow' },
  { tool: 'read_file', pattern: '**/.env', effect: 'deny' },
  { tool: 'write_file', pattern: 'src/**', effect: 'ask' },
  { tool: 'write_file', pattern: '**/*.lock', effect: 'deny' },
  { tool: '*', pattern: 'secrets/**', effect: 'deny' },
  { tool: 'run_tests', effect: 'allow' },
];

await check('工作区内的读取被放行', () => {
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/app.js' } }, policy), 'allow');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/deep/nested/a.js' } }, policy), 'allow');
  assertEqual(authorize({ tool: 'read_file', args: { path: './src//app.js' } }, policy), 'allow');
});

await check('deny 优先于 allow', () => {
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/config/.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: '.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'a/b/.env' } }, policy), 'deny');
});

await check('路径规范化阻止 .. 与反斜杠绕过', () => {
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/../.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src\\config\\.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/sub/../../.env' } }, policy), 'deny');
});

await check('写入工作区需要确认，锁文件拒绝', () => {
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/app.js' } }, policy), 'ask');
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/yarn.lock' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/sub/../yarn.lock' } }, policy), 'deny');
});

await check('ask 优先于 allow', () => {
  const local = [
    { tool: 'write_file', pattern: 'src/README.md', effect: 'allow' },
    { tool: 'write_file', pattern: 'src/**', effect: 'ask' },
  ];
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/README.md' } }, local), 'ask');
});

await check('通配工具与无路径工具', () => {
  assertEqual(authorize({ tool: 'run_tests', args: {} }, policy), 'allow');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'secrets/token.txt' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'web_search', args: {} }, policy), 'deny');
  assertEqual(authorize({ tool: 'write_file', args: {} }, policy), 'deny');
});

await check('没有规则命中时默认拒绝', () => {
  assertEqual(authorize({ tool: 'delete_repo', args: { path: 'src/app.js' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'docs/guide.md' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'run_tests', args: {} }, []), 'deny');
});
