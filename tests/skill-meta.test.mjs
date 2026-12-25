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
  suiteVersion: '20',
  suiteSha: '0be5703d1f26b609',
  sharedSha: {
    'tests/lib/skill-suite.mjs': '0be5703d1f26b609',
    'tests/lib/feature-usage.mjs': '1c2c588c534ca85f',
    'tests/trio-hint.test.mjs': 'c3ec49dd8ef581e6',
    'docs/interop.md': '21f3c6b77c1ee0b2',
    'docs/roadmap.md': 'e86225d4bb6ae7da',
    'scripts/trio-hint.mjs': '73c68845d0293c84',
    'scripts/read-doc.mjs': '6b3e4513be9683f9',
    'docs/decisions/0001-dong-bo-file-dung-chung.md': 'b73ab123631b6605',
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
    {
      /* Hook NÓI khi `rules.json` khai version LẠ.
       *
       * Thay đổi riêng của repo này trong vòng sửa v0.3.0 ban đầu KHÔNG có bài kiểm nào: một
       * người duyệt vô hiệu hoá cả nhánh đó và 88/88 vẫn xanh. Repo nghiêm nhất của bộ vừa vi
       * phạm luật số 2 của chính nó, ở đúng dòng code nó vừa thêm.
       *
       * Từ 0.5 cấu hình HỎNG cũng phải nói (một lần mỗi phiên): im thì người dùng tưởng mọi luật vẫn
       * đang được canh, y như với version lạ.
       */
      name: 'rules.json khai version LẠ - hook phải NÓI',
      files: { 'rules.json': JSON.stringify({ contract: 'rules.json v9', rules: [] }) },
      mustSpeak: true,
    },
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
    { name: 'rules.json HỎNG cú pháp - hook phải NÓI', files: { 'rules.json': '{ "rules": [ , ] }' }, mustSpeak: true },
    { name: 'rules.json là MẢNG - hook phải NÓI', files: { 'rules.json': '[]' }, mustSpeak: true },
    {
      name: 'luật thiếu pattern - hook báo cấu hình hỏng, không in hàng vạn vi phạm giả',
      files: {
        'rules.json': JSON.stringify({
          rules: [{ id: 'X', title: 't', why: 'w - v0.2.0', files: ['**/*'], forbid: [{ regex: 'x' }] }],
        }),
        'src/a.js': 'const x = 1\n',
      },
      mustSpeak: true,
    },
  ],
  scripts: ['read-doc.mjs', 'rule-lint.mjs', 'new-rule-test.mjs', 'rule-proof.mjs', 'rule-variants.mjs', 'rule-history.mjs'],
  // trio-hint.mjs in RỖNG với --exit-zero (đó là cách nó im khi người dùng tắt gợi ý),
  // nên phép kiểm "mọi script in gì đó" không áp được. Nó có bài kiểm riêng:
  // tests/trio-hint.test.mjs.
  scriptsNotChecked: {
    'trio-hint.mjs':
      'in RỖNG với --exit-zero (đó là cách nó im khi người dùng tắt gợi ý) nên phép kiểm ' +
      '"mọi script in gì đó" không áp được; có bài kiểm riêng tests/trio-hint.test.mjs - 2026-12-03',
  },
})
