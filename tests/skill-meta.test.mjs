/**
 * Phần "đóng gói" của plugin: manifest, frontmatter từng skill, lệnh chèn, agent soát, hook,
 * bản portable, liên kết trong tài liệu.
 *
 * Luật nằm ở tests/lib/skill-suite.mjs (giống hệt nhau ở cả ba repo của bộ). File này chỉ khai
 * những thứ RIÊNG của repo - trước đây ba repo có ba bản chép tay khác nhau đúng hai dòng. Luật
 * "hai bản phải giống hệt" này chính là kiểu `identical` mà gói hỗ trợ, nhưng ba repo nằm rời nên
 * không có vùng quét chung để canh - ghi ở CONTRIBUTING.md thay vì giả vờ đã canh.
 */
import { fileURLToPath } from 'node:url'
import { registerSkillMetaTests } from './lib/skill-suite.mjs'

registerSkillMetaTests({
  root: fileURLToPath(new URL('..', import.meta.url)),
  // Bump SUITE_VERSION trong skill-suite.mjs rồi khai lại sha ở đây - xem AGENTS.md.
  suiteVersion: '6',
  suiteSha: '3b6bd7ca94a3770e',
  sharedSha: {
    'tests/lib/skill-suite.mjs': '3b6bd7ca94a3770e',
    'tests/lib/feature-usage.mjs': '688af047aafbed8e',
    'tests/trio-hint.test.mjs': 'c3ec49dd8ef581e6',
    'docs/interop.md': '54fafd6eba04f31e',
    'docs/roadmap.md': '4b2dce20610c5247',
    'scripts/trio-hint.mjs': '95b7cbd14e725899',
  },
  pluginName: 'rules-to-tests',
  marketplace: 'rule-tests-marketplace',
  skills: ['choose', 'lint', 'new'],
  writesFiles: ['new'],
  agents: ['rule-breaker'],
  readOnlyAgents: ['rule-breaker'],
  sharedVocabulary: [
    ['skills/new/SKILL.md', ['kiểm ngược', 'why', 'allow', 'exclude']],
    ['references/allow-list.md', ['ngày']],
    ['scripts/rule-lint.mjs', ['allowEmpty']],
  ],
  hookFixtures: [
    { name: 'không có rules.json - hook phải IM', files: { 'README.md': '# trống\n' }, mustBeQuiet: true },
    {
      name: 'có vi phạm thật - hook phải NÓI',
      files: {
        'rules.json': JSON.stringify({
          rules: [
            {
              id: 'X-01',
              title: 'cấm ghi thẳng',
              why: 'hai nơi cùng ghi thì số lệch - v0.2.0',
              files: ['src/**/*.js'],
              forbid: [{ pattern: 'points_ledger', message: 'ghi thẳng' }],
            },
          ],
        }),
        'src/a.js': "db.table('points_ledger').insert({})\n",
      },
      mustSpeak: true,
    },
    { name: 'rules.json HỎNG cú pháp', files: { 'rules.json': '{ "rules": [ , ] }' } },
    { name: 'rules.json là MẢNG', files: { 'rules.json': '[]' } },
    {
      name: 'luật thiếu pattern - hook phải im, không in hàng vạn vi phạm giả',
      files: {
        'rules.json': JSON.stringify({
          rules: [{ id: 'X', title: 't', why: 'w - v0.2.0', files: ['**/*'], forbid: [{ regex: 'x' }] }],
        }),
        'src/a.js': 'const x = 1\n',
      },
      mustBeQuiet: true,
    },
  ],
  scripts: ['rule-lint.mjs', 'new-rule-test.mjs'],
  // trio-hint.mjs in RỖNG với --exit-zero (đó là cách nó im khi người dùng tắt gợi ý),
  // nên phép kiểm "mọi script in gì đó" không áp được. Nó có bài kiểm riêng:
  // tests/trio-hint.test.mjs.
  scriptsNotChecked: ['trio-hint.mjs'],
})
