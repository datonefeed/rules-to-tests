<p align="center">
  <img src="assets/banner.svg" alt="rules-to-tests" width="880">
</p>

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-0.4.1-fb923c">
  <img alt="license: MIT" src="https://img.shields.io/badge/license-MIT-3b82f6">
  <img alt="claude code" src="https://img.shields.io/badge/Claude%20Code-plugin-8b5cf6">
  <img alt="node" src="https://img.shields.io/badge/node-%E2%89%A5%2018-5fd39b">
  <img alt="deps" src="https://img.shields.io/badge/dependencies-0-5fd39b">
</p>

<p align="center"><a href="README.md">English</a> · <b>Tiếng Việt</b></p>

# rules-to-tests

**Luật bị quên lần thứ ba thì đừng viết lại - biến nó thành thứ đỏ được.** Một plugin Claude Code biến luật đó thành
một phép kiểm CI của bạn chạy - không phụ thuộc gì thêm.

---

## Vấn đề

Có một lớp luật mà người (và agent) quên đi quên lại. Vài ví dụ quen thuộc: *chỉ một nơi được ghi
vào sổ cái*, *đừng tìm bằng mẫu chuỗi trên cột mã*, *hai bản cấu hình chép tay phải giống hệt*.

Bạn nhắc. Bạn viết vào tài liệu. Ba tuần sau nó bị phá tiếp. Không phải vì ai lười - mà vì **không
có gì đỏ khi vi phạm**. Luật sống trong trí nhớ thì nó cạnh tranh với mọi thứ khác đang chiếm trí
nhớ, và nó thua.

| Lần vi phạm | Làm gì |
|---|---|
| 1 | nhắc trong phiên |
| 2 | viết thành luật, kèm vì sao |
| **3** | **thành bài kiểm** - nếu máy kiểm được |

Phương pháp đầy đủ nằm trong chính skill - gõ `/rules-to-tests:choose`, hoặc đọc
[skills/new/SKILL.md](skills/new/SKILL.md). README này nói về **gói**: lệnh, cách cài, hook,
giới hạn.

---

## Ba lệnh

| Lệnh | Làm gì | Tự kích hoạt? |
|---|---|---|
| `/rules-to-tests:choose` | luật này có đáng thành bài kiểm không, và thuộc kiểu nào trong bốn kiểu | có |
| `/rules-to-tests:lint [mã]` | chạy bộ luật, giải thích từng vi phạm, chỉ ra luật nào đang quét 0 file | có |
| `/rules-to-tests:new "<luật>"` | dựng luật, rồi bắt buộc đi qua bước kiểm ngược đỏ-xanh-đỏ | **không** - ghi file |

`lint` chạy trong **ngữ cảnh tách riêng** (`context: fork`, `agent: Explore`): nó không mang theo
lịch sử phiên, nên nó không bị dẫn dắt bởi đoạn code bạn vừa viết, và nó chỉ đọc.

**Tấn công mẫu dò của chính mình.** Agent `rules-to-tests:rule-breaker` đi sáu hướng tìm cách
**vi phạm luật mà vẫn qua được phép kiểm**: viết lại cú pháp · tên dựng lúc chạy · gọi gián tiếp ·
lọt qua phạm vi · ngoại lệ quá rộng · luật không còn quét được file nào. Nhiều luật thì mở song
song, mỗi luật một agent.

Nó khai `tools: Read, Grep, Glob` - không `Write`, không `Edit`, không `Bash`, không `Task`. Người
phá và người vá là hai vai.

**Gọi nó từ `/rules-to-tests:new`, hoặc từ phiên chính** - không gọi từ `lint`. `lint` chạy trong
ngữ cảnh tách riêng (`context: fork`), và việc một skill đã fork có mở được subagent nữa hay không
thì **tài liệu không nói** (dòng F34 trong bảng tính năng). Gói không dựa vào thứ chưa xác nhận.

Cái giá đắt nhất của một phép kiểm không phải lúc nó đỏ oan, mà lúc người ta **tin nó đang canh thứ
nó không canh**.

---

## Cài

**1. Qua marketplace (khuyên dùng)**

```
/plugin install rules-to-tests --marketplace datonefeed/rules-to-tests
```

Hoặc hai bước, nếu Claude Code của bạn cũ hơn 2.1.275:

```
/plugin marketplace add datonefeed/rules-to-tests
/plugin install rules-to-tests@rule-tests-marketplace
```

**2. Thử một phiên, không cài**

```bash
git clone https://github.com/datonefeed/rules-to-tests.git && claude --plugin-dir ./rules-to-tests
```

Sửa file trong lúc đang chạy thì gõ `/reload-plugins`.

**3. Không dùng plugin**

Chép cả thư mục repo vào `~/.claude/skills/rules-to-tests/` - nó tự nạp ở phiên sau dưới tên
`rules-to-tests@skills-dir`, kèm đủ cả ba lệnh.

**Công cụ agent khác** (claude.ai, Skills API, Codex, Cursor): dùng
[portable/rules-to-tests/SKILL.md](portable/rules-to-tests/SKILL.md) - một file, tự đứng được, chỉ
dùng những khoá frontmatter mà bản đặc tả chung cho phép. Hai công cụ Node chạy độc lập với mọi
công cụ, và đó cũng là cách dùng chúng trong CI:

```bash
node scripts/rule-lint.mjs
node scripts/new-rule-test.mjs --id ARCH-01 --title "…" --why "…" --files "src/**/*.js" --forbid "…"
```


### Lỗi "Host key verification failed" khi cài hoặc cập nhật

Claude Code tải plugin bằng git: thử SSH trước, SSH hỏng thì tự lùi sang HTTPS - **trừ khi** máy chưa
từng biết khoá host SSH của GitHub: khi đó nó dừng hẳn ở
`No ED25519 host key is known for github.com … Host key verification failed`. Thêm khoá một lần, sau
khi so dấu vân tay với trang chính thức của GitHub ("GitHub's SSH key fingerprints"):

```bash
ssh-keyscan -t ed25519 github.com > github.key
ssh-keygen -lf github.key        # phải in đúng dấu vân tay ED25519 GitHub công bố
cat github.key >> ~/.ssh/known_hosts
```

Dấu vân tay khác thì KHÔNG thêm. Rồi chạy lại lệnh cài hoặc `claude plugin update`.

---

## Bắt đầu nhanh

```
/rules-to-tests:new "chỉ src/ledger.js được ghi vào bảng điểm thưởng"
```

```
Luật này bị phá lần thứ ba rồi. Tôi viết lại vào tài liệu cho rõ hơn chắc được?
```

```
/rules-to-tests:lint ARCH-01
```

---

## Luồng

<p align="center">
  <img src="assets/flow.svg" alt="chọn, dựng, kiểm ngược, chạy, ghi hồ sơ" width="880">
</p>

---

## Trước / sau

```
# TRƯỚC - luật sống trong tài liệu
docs/kien-truc.md:  "Chỉ ledger.js được ghi vào bảng điểm thưởng."

$ git log --oneline -- src/returns.js
  a1b2c3d  fix: trừ tồn khi trả hàng      <- ghi thẳng, không ai thấy
```

```
# SAU - luật sống trong một lệnh
$ node scripts/rule-lint.mjs
rule-lint: 2 luật · dự án có 8 file (phạm vi từng luật in ở dòng của nó)
  ĐỎ    ARCH-01 - chỉ src/ledger.js được ghi vào bảng điểm thưởng (4 file)
        vì sao luật này tồn tại: hai nơi cùng ghi thì số dư lệch mà không
        truy được ai ghi dòng nào - 2026-03-18
        src/returns.js:4  chạm thẳng vào bảng điểm thưởng - phải gọi hàm trong src/ledger.js
          khớp: points_ledger
  ĐẠT   DATA-01 - không tìm bằng mẫu chuỗi trên cột mã thành viên (5 file)
```

Con số `(4 file)` và `(N file, bỏ qua M)` là thứ đáng nhìn trước khi mừng vì màu xanh - xem mục
Giới hạn. Và repo này **tự chạy luật của chính nó**: `rules.json` ở gốc kho khai bốn luật về
hook và về script, CI chạy chúng mỗi lần đẩy.

Câu báo lỗi **mang theo lý do của luật**. Đó là chủ ý: trường `why` là **bắt buộc** của công cụ,
không phải khuyến nghị - luật không nói vì sao sẽ bị nới ở lần phiền đầu tiên.

---

## Bằng chứng: luật xanh có thật sự đang canh không

`rule-lint` nói code có vi phạm không. Nó không nói được mẫu dò của bạn có nghĩa hay không. Hai công cụ này
nói được:

```bash
node scripts/rule-history.mjs --files "src/**/*.js" --forbid "points_ledger"   # đã bị phá mấy lần, commit nào
node scripts/rule-proof.mjs                                                    # từng luật có đỏ được không
```

`rule-proof` đọc mẫu vi phạm trong `rules.proof.json`, tự viết lại chúng theo những cách bình thường, rồi báo
chỗ lọt. Lần đầu chạy trên chính repo này:

```
ĐỎ      HOOK-02 - hook không gọi mạng và không chạy tiến trình con (3 mẫu đỏ, 1 mẫu xanh, 19 cách viết lại)
        LỌT ở red[2] (hooks/x.mjs) khi mô-đun có sẵn của Node: 'node:fs' ↔ 'fs':
          | import { execSync } from 'child_process'
```

Luật đó đã xanh suốt từ v0.2.0. Khuôn file và cách áp dụng dần cho dự án có sẵn nhiều luật:
[references/proof-and-history.md](references/proof-and-history.md).

---

## Hook làm gì, bật tắt thế nào

Gói đăng ký **hai** hook. Cả hai chỉ báo, không bao giờ chặn:

| | Sau mỗi lần Claude ghi file (`PostToolUse`) | Cuối mỗi lượt trả lời (`Stop`) |
|---|---|---|
| File | `hooks/edit-feedback.mjs` | `hooks/rule-lint-warning.mjs` |
| Nói với ai | **Claude**, kèm một dòng cho bạn biết là đã nói | **bạn** |
| Kiểm gì | đúng một file vừa ghi | cả dự án, in tối đa 4 chỗ |
| Lặp lại | chỉ nói lại khi tập vi phạm của file đó đổi | chỉ nói lại khi tập vi phạm của dự án đổi |

Điểm chung:

| | |
|---|---|
| Chặn gì | **không bao giờ** - luôn thoát 0, kể cả khi hỏng. File đã ghi xong rồi, hook chỉ báo |
| Ghi gì | **không ghi gì vào dự án của bạn**. Mỗi hook ghi đúng một file nhỏ NGOÀI dự án (thư mục dữ liệu của plugin, không có thì thư mục tạm) để khỏi nhắc lại y nguyên một câu |
| Gọi mạng | không. `plugin.json` khai `network.hosts: []` - gói không chạm tới host nào |
| Bật thế nào | tự bật khi thư mục làm việc, hoặc một thư mục cha **trong cùng kho git**, có `rules.json`. Không có thì im |
| Khi không có vi phạm | im luôn |
| Khi `rules.json` hỏng | hook cuối lượt nói một lần mỗi phiên: im thì trông y hệt "không có vi phạm" |
| Tắt thế nào | đổi tên `rules.json`, hoặc tắt cả plugin bằng `/plugin disable` |

Một hook chặn lượt trả lời vì một luật kiến trúc là một hook dễ bị gỡ sớm. Nhắc ngay lúc
vừa sửa xong thì rẻ hơn nhiều so với lúc CI đỏ, mà lại không cản ai.

Vì sao không ship ở trạng thái tắt: hook của plugin chạy ngay khi plugin được bật, và tài liệu nói
rõ *"There is no way to disable an individual hook while keeping it in the configuration"*. Nên nó
**tự im** thay vì tự tắt. Mỗi file khoảng 100 dòng - hook chạy bằng quyền của bạn, nên hãy đọc
trước khi bật, kể cả hai hook này.

---

## Cấu trúc

```
.claude-plugin/   plugin.json · marketplace.json · icon.png
skills/           choose · lint · new                 -> ba lệnh /…
agents/           rule-breaker.md  (chỉ Read, Grep, Glob)
hooks/            hooks.json + edit-feedback.mjs · rule-lint-warning.mjs  (chỉ cảnh báo)
scripts/          rule-lint · rule-proof · rule-history · new-rule-test   (Node thuần, 0 phụ thuộc)
references/       7 trang - chọn luật, bằng chứng và lịch sử, viết bài kiểm đọc mã nguồn, ngoại lệ, CI, kiểm định kỳ
templates/        6 mẫu: rules.json, rules.proof.json, bài kiểm, workflow CI, workflow định kỳ, hồ sơ luật
examples/         dự án mẫu có hai luật mô tả bằng lời và hai vi phạm thật
portable/         bản một file cho công cụ không phải Claude Code
evals/            5 ca chấm plugin (4 nên kích hoạt, 1 KHÔNG nên)
docs/             bảng tính năng Claude Code đã kiểm chứng
tests/            bài kiểm của gói, trong đó có nhóm chạy thử chính mã do mình sinh ra
```

---

## Giới hạn - đọc trước khi tin màu xanh

**Chống vi phạm VÔ TÌNH, không chống cố tình lách.** Một luật bắt được đoạn code người ta viết khi quên
luật. Nó không cố chặn người quyết tâm lách: chèn chú thích vào giữa tên bị cấm, ghép tên từ nhiều chuỗi,
gọi gián tiếp. Vài cách trong đó tình cờ vẫn bị bắt, nhưng một lần cố tình lách mà lọt là **giới hạn đã
khai, không phải lỗi**. Cần chặn cố tình lách thì đó là việc của duyệt code và phân quyền.

**Cả hai công cụ dò mẫu chuỗi, không phân tích cú pháp.** Chúng không bắt được: tên dựng lúc chạy ·
gọi gián tiếp qua nhiều lớp · luật phụ thuộc kiểu dữ liệu · luật về thứ tự thực hiện · mã đã nén.
Khi nào nên nâng lên phân tích cú pháp thật: [references/beyond-grep.md](references/beyond-grep.md).

**Hai kiểu "xanh mà không canh gì", cả hai đều im lặng:**

1. **Luật không còn quét được file nào** - đổi cấu trúc thư mục là glob trượt hết. Cả hai công cụ
   đều chặn: `rule-lint.mjs` coi phạm vi rỗng là một vi phạm (khai `"allowEmpty": true` cho luật
   cố ý trỏ vào thư mục chưa có), còn bài kiểm sinh bởi `new-rule-test.mjs` có sẵn một ca canh
   điều đó. **Đừng xoá ca đó khi dọn code.**
2. **Luật có quét, nhưng đã bỏ qua đúng những file đáng quét** - khai hết vào `allow` thì luật vô
   hiệu 100% mà màu vẫn xanh. Công cụ **không** chặn chuyện này (nó không biết ngoại lệ nào là
   chính đáng), nên nó in ra con số: `(N file, bỏ qua M)`. `M` lớn dần qua từng tháng là dấu hiệu
   luật đang chết dần - đó là lý do mọi ngoại lệ bắt buộc có **ngày**.

**Và một chỗ `rule-lint` không bao giờ biết:** mẫu dò của bạn **có nghĩa** hay không. Một mẫu không bao
giờ khớp cái gì vẫn "đạt". `rule-proof` bắt được chuyện đó, với điều kiện bạn đưa cho nó mẫu vi phạm.
Những đường nó không nghĩ ra thì agent `rule-breaker` đi tìm.

Vài giới hạn nhỏ hơn:

- `--root` mặc định là **thư mục chứa file cấu hình**, nên glob viết tương đối với nơi đặt
  `rules.json`. Đặt `rules.json` cho một app con trong kho lớn thì nhớ điều này.
- Hồ sơ luật (bước 5) **không có chỗ chứa mặc định** - gói không tạo thư mục mới cho nó. Để cạnh
  `rules.json` hoặc trong tài liệu kiến trúc của bạn.
- `rule-proof.mjs` chỉ thử những cách viết lại trong danh sách của nó, nhiều nhất là cho JavaScript /
  TypeScript. Đuôi khác thì chỉ mẫu gốc được thử, và nó in NHẮC.

**Chạy không tương tác (`claude -p`, CI, agent gọi agent).** Không ai ở đó để duyệt gì, nên ba thứ
khác đi - thấy ở các lượt dùng thử độc lập (CHANGELOG), không phải đoán:

- **Ghi file mặc định bị từ chối.** `new` ghi vào dự án của bạn. Chạy với `--permission-mode acceptEdits`, hoặc duyệt
  trong phiên tương tác. Gói **cố ý không** khai sẵn `Write` hay `Edit`: làm vậy là cho plugin ghi
  bất kỳ đâu trong dự án mà không hỏi, mỗi lần skill chạy.
- **Lệnh kiểm của chính dự án bị từ chối** (`npm test`, `node --test`…). Gói không tự cấp quyền chạy
  code của bạn. Muốn skill tự chạy bài kiểm thì cấp đúng quyền đó, ví dụ
  `--allowedTools "Bash(npm test *)"`.
- **Script của chính plugin đã được khai sẵn quyền**, dưới dạng một lệnh Bash đơn. Tài liệu tham
  khảo của plugin nằm ngoài thư mục làm việc nên đọc thẳng cũng bị từ chối; skill in nó ra bằng
  `scripts/read-doc.mjs`.

---

## Lỗi đã biết

Lỗi vừa và nhẹ còn mở của bản này - mỗi lỗi kèm chuyện gì xảy ra, vì sao chưa sửa, cách tránh - ở
[docs/known-issues.md](docs/known-issues.md). Lỗi nặng (báo xanh trên thứ hỏng, mất hoặc ghi đè dữ
liệu người dùng, lệnh chính không chạy) được sửa trước khi phát hành, không ghi ở đó. Các quyết định
gần đây, kèm số đo và ý kiến bất đồng, ở [docs/decisions/](docs/decisions/).

## FAQ

**Khác gì bộ lọc mã (linter) sẵn có?** Bộ lọc mã canh luật của **ngôn ngữ**. Gói này canh luật của
**dự án bạn**: tên bảng của bạn, ranh giới mô-đun của bạn, quy ước tài liệu của bạn - những thứ
không công cụ nào biết trước.

**Tôi viết luật xong, sao phải kiểm ngược?** Vì một bài kiểm luôn xanh trông **giống hệt** một bài
kiểm đang bảo vệ bạn. Ba lần chạy đỏ-xanh-đỏ là thứ duy nhất phân biệt được hai cái đó.

**Có một file buộc phải phá luật thì sao?** Thêm nó vào danh sách ngoại lệ, kèm **lý do và ngày** -
công cụ đỏ khi thiếu ngày. Tuyệt đối không nới mẫu dò: nới một lần là lỏng với mọi file, kể cả
những file chưa ai viết.

**Agent `rule-breaker` có sửa luật giúp tôi không?** Không. Nó khai `tools: Read, Grep, Glob`.
Người phá và người vá phải là hai vai.

---

## Benchmark

rules-to-tests chưa có benchmark, nên README này không đưa ra con số nào về việc gói giúp được bao nhiêu. Thứ đứng sau các hành vi
mô tả ở đây là bộ bài kiểm (`node --test "tests/*.test.mjs"`, không cần Claude, không cần mạng). Trong bộ ba, gói duy nhất
có benchmark đã đo là html-to-code-handoff - xem
[`benchmarks/`](https://github.com/datonefeed/html-to-code-handoff/tree/main/benchmarks).

## Bộ ba

Ba plugin, mỗi cái **chạy đủ một mình**, nối nhau bằng **file có version** chứ không gọi nhau:

```
  bản thiết kế
       │
       ▼
  ① scan  ② convert  ③ review   html-to-code-handoff   →  parity-table v1
       │  ↘ thấy một lỗi LẶP LẠI?
  ④ new                          rules-to-tests        →  rules.json v1
       │  ↘ bài học đáng giữ giữa các phiên?
  ⑤ memory                       ai-rules-setup        →  lessons v1
```

| Repo | Dùng khi |
|---|---|
| [html-to-code-handoff](https://github.com/datonefeed/html-to-code-handoff) | một bản thiết kế phải thành code, và mọi chỗ hở - kể cả chỗ bản thiết kế tự mâu thuẫn - phải tới tay người quyết thay vì bị tự chọn im lặng |
| **rules-to-tests** (repo này) | cùng một lỗi quay lại mãi, và viết vào tài liệu thêm lần nữa đã hết tác dụng |
| [ai-rules-setup](https://github.com/datonefeed/ai-rules-setup) | luật cho agent đã phình to, hoặc hai file luật đã lệch nhau |

Mỗi mũi tên là **một lời gợi ý hai dòng** (việc nên làm; lệnh cài và cách tắt), không bao giờ là một lệnh tự chạy. Tắt gợi ý:
`PLUGIN_TRIO_HINTS=0`. Định dạng file: [docs/interop.md](docs/interop.md) - giống hệt nhau ở cả
ba repo. Cài cả bộ: [datonefeed/claude-plugins](https://github.com/datonefeed/claude-plugins).

> **Về gợi ý chéo.** `PLUGIN_TRIO_HINTS=0` tắt **dòng gợi ý** do script sinh ra. Nó không xoá
> được phần văn trong skill nói rằng bước tiếp theo tồn tại - đó là hướng dẫn cho mô hình, không
> phải thứ bật tắt được. Đặt biến này ở môi trường shell nơi bạn khởi chạy Claude Code.
>
> **Đừng đăng ký hai marketplace cho cùng một plugin.** Chọn **một** đường: hoặc marketplace
> riêng của repo này, hoặc marketplace chung `datonefeed/claude-plugins`.

## Đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md) và [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
Trước khi gửi:

```bash
node --test "tests/*.test.mjs"
claude plugin validate . --profile directory
```

**Lỗ hổng bảo mật:** đừng mở issue công khai - xem [SECURITY.md](SECURITY.md). Ở đó cũng ghi rõ
gói này chạm vào những gì trên máy bạn, và chỗ nào có bài kiểm canh lời hứa đó.

**Giấy phép:** [MIT](LICENSE) © Phạm Thành Đạt.

---
