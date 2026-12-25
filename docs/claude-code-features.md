# Tính năng Claude Code mà gói này dùng - và chỗ đã kiểm chứng

Mọi dòng dưới đây được đối chiếu với tài liệu chính thức ở `code.claude.com/docs` khi gói ra bản
**v0.2.0**, với `claude --version` **2.1.333**.

**Luật của bảng này:** tính năng nào KHÔNG xác nhận được trong tài liệu chính thức thì
**không dùng**, và vẫn được ghi lại ở đây dưới trạng thái *chưa xác nhận*, kèm cách làm
thay thế. Lý do: một khoá frontmatter viết sai tên bị Claude Code **bỏ qua im lặng, không**
**báo lỗi** (F42) - nên một tính năng tưởng tượng trông y hệt một tính năng đang chạy.

**Cột cuối không được viết tay.** Nó được đọc ra từ chính repo mỗi lần sinh lại file này,
và có một bài kiểm sinh lại trong bộ nhớ rồi so với file trên đĩa - lệch là đỏ. Lý do rất
cụ thể: ở vòng thử độc lập, cột này từng mô tả một gói **khác** với gói đang ship (khai
`context: fork` ở một skill không có khoá đó, khai lệnh chèn ở một skill không có lệnh
chèn nào). Một bảng kiểm chứng sai nguy hiểm hơn không có bảng, vì người đọc tin nó thay
cho đọc code.

```bash
node tests/lib/feature-usage.mjs --write   # sinh lại file này từ repo
```

| Mã | Tính năng | Có trong tài liệu? | Phiên bản tối thiểu | Dùng ở đâu trong repo này |
|---|---|---|---|---|
| F01 | `.claude-plugin/plugin.json` - `name` là khoá duy nhất bắt buộc | [Có](https://code.claude.com/docs/en/plugins/manifest-reference.md) | - | plugin `rules-to-tests` |
| F02 | `author` là một đối tượng `{ "name": … }` | [Có](https://code.claude.com/docs/en/plugins/manifest-reference.md) | - | `plugin.json` |
| F03 | `author` viết dạng chuỗi | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F04 | `version`, `description`, `keywords`, `license`, `homepage`, `repository` | [Có](https://code.claude.com/docs/en/plugins/manifest-reference.md) | - | `plugin.json` |
| F05 | Khoá lạ ở cấp cao nhất bị loại bỏ, không báo lỗi | [Có](https://code.claude.com/docs/en/plugins/manifest-reference.md) | - | lý do bảng này tồn tại |
| F06 | `.claude-plugin/marketplace.json` cần `name`, `owner`, `plugins` | [Có](https://code.claude.com/docs/en/plugins/create-marketplace.md) | - | `marketplace.json` |
| F07 | Plugin nằm ngay gốc marketplace: `"source": "./"` | [Có](https://code.claude.com/docs/en/plugins/marketplace-reference.md) | - | `marketplace.json` |
| F08 | Mã cài = `<tên entry>@<tên marketplace>`; giữ hai tên trùng nhau | [Có](https://code.claude.com/docs/en/plugins/create-marketplace.md) | - | README, mục cài đặt |
| F09 | `claude plugin marketplace add <owner>/<repo>` | [Có](https://code.claude.com/docs/en/plugins/create-marketplace.md) | - | README, mục cài đặt |
| F10 | `skills/<thư-mục>/SKILL.md` → lệnh `/<plugin>:<thư-mục>` | [Có](https://code.claude.com/docs/en/plugins/components.md) | - | `/rules-to-tests:choose`, `/rules-to-tests:lint`, `/rules-to-tests:new` |
| F11 | Skill lồng sâu (`skills/a/b/SKILL.md`) | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F12 | Chỉ `plugin.json` được nằm trong `.claude-plugin/` | [Có](https://code.claude.com/docs/en/plugins/create.md) | - | cấu trúc repo |
| F13 | `agents/<tên>.md`; thư mục con được, thành `<plugin>:<thư-mục>:<tên>` | [Có](https://code.claude.com/docs/en/sub-agents.md) | - | `agents/rule-breaker.md` |
| F14 | Agent `tools:` - danh sách công cụ, bỏ trống là thừa hưởng tất cả | [Có](https://code.claude.com/docs/en/sub-agents.md) | - | rule-breaker: Read, Grep, Glob |
| F15 | Agent `tools: Bash(lệnh …)` lọc theo lệnh | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F16 | Agent của plugin bỏ qua `permissionMode`, `hooks`, `mcpServers` | [Có](https://code.claude.com/docs/en/plugins/components.md) | - | biết để KHÔNG khai ba khoá đó trong `agents/` |
| F17 | Agent `model`, `effort`, `color`, `maxTurns` | [Có](https://code.claude.com/docs/en/sub-agents.md) | - | `effort: high` |
| F18 | Nhiều agent chạy song song (mặc định ít nhất 20 cùng lúc) | [Có](https://code.claude.com/docs/en/sub-agents.md) | - | `lint`, `new` |
| F19 | `hooks/hooks.json` ở gốc plugin, cùng khuôn với `settings.json` | [Có](https://code.claude.com/docs/en/plugins/components.md) | - | `Stop`, `PostToolUse` |
| F20 | Hook thoát 0 + `systemMessage` → cảnh báo cho người dùng, không chặn | [Có](https://code.claude.com/docs/en/hooks.md) | - | hook của gói chỉ cảnh báo |
| F21 | Hook thoát 2 CHẶN ở các sự kiện chặn được (`Stop`, `PreToolUse`…) | [Có](https://code.claude.com/docs/en/hooks.md) | - | biết để KHÔNG dùng - hook của gói luôn thoát 0 |
| F22 | Tắt riêng một hook mà vẫn giữ nó trong cấu hình | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F23 | Hook của plugin chạy ngay khi plugin được bật, không chờ skill | [Có](https://code.claude.com/docs/en/plugins/components.md) | - | README, mục hook |
| F24 | `${CLAUDE_PLUGIN_ROOT}` trong thân skill / agent và trong lệnh hook | [Có](https://code.claude.com/docs/en/plugins/manifest-reference.md) | - | `skills/choose`, `skills/lint`, `skills/new`, `hooks/hooks.json` |
| F25 | `${CLAUDE_SKILL_DIR}` = thư mục chứa SKILL.md, **không phải** gốc plugin | [Có](https://code.claude.com/docs/en/skills.md) | - | không dùng - script nằm ở gốc plugin, nên dùng `${CLAUDE_PLUGIN_ROOT}` |
| F26 | Biến `${…}` KHÔNG có trong môi trường lệnh Bash mà Claude chạy | [Có](https://code.claude.com/docs/en/plugins/manifest-reference.md) | - | vì sao hook đọc `process.env`, không nội suy chuỗi |
| F27 | Chèn kết quả lệnh vào thân skill bằng cú pháp `!` + lệnh trong dấu huyền | [Có](https://code.claude.com/docs/en/skills.md) | - | `lint`, `new` |
| F28 | `allowed-tools` chỉ MIỄN HỎI, **không** hạn chế công cụ | [Có](https://code.claude.com/docs/en/skills.md) | - | vì sao chặn ghi file nằm ở `agents/`, không ở skill |
| F29 | Lệnh ghép (`a && b`, `a || b`) không được `Bash(a *)` phủ | [Có](https://code.claude.com/docs/en/permissions.md) | - | vì sao script có `--exit-zero` thay cho `|| true` |
| F30 | `disable-model-invocation: true` - chỉ chạy khi người dùng gõ lệnh | [Có](https://code.claude.com/docs/en/skills.md) | - | `new` |
| F31 | `user-invocable: false` - chỉ Claude gọi, ẩn khỏi menu `/` | [Có](https://code.claude.com/docs/en/skills.md) | - | không dùng |
| F32 | `context: fork` - chạy trong ngữ cảnh tách riêng | [Có](https://code.claude.com/docs/en/skills.md) | - | `lint` |
| F33 | `agent: Explore | Plan | general-purpose | <agent riêng>` | [Có](https://code.claude.com/docs/en/skills.md) | - | `lint → Explore` |
| F34 | `agent:` nhận agent của plugin (`<plugin>:<tên>`) | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F35 | `effort: low | medium | high | xhigh | max` | [Có](https://code.claude.com/docs/en/skills.md) | - | `choose: medium`, `lint: high`, `new: high` |
| F36 | `paths` - glob quyết định skill tự kích hoạt ở loại file nào | [Có](https://code.claude.com/docs/en/skills.md) | - | `lint` |
| F37 | `paths` có LÀM HẸP hoàn toàn điều kiện kích hoạt không | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F38 | `argument-hint`, `arguments`, `$ARGUMENTS`, `$0`, `$name` | [Có](https://code.claude.com/docs/en/skills.md) | - | `lint`, `new` |
| F39 | `when_to_use` (gạch DƯỚI, không phải gạch ngang) | [Có](https://code.claude.com/docs/en/skills.md) | - | `choose`, `lint`, `new` |
| F40 | `disallowed-tools` trong frontmatter của SKILL.md | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F41 | `model`, `shell`, `hooks` trong frontmatter của SKILL.md | [Có](https://code.claude.com/docs/en/skills.md) | - | không dùng - giữ mặc định |
| F42 | Khoá sai tên bị bỏ qua IM LẶNG, không báo lỗi | [Có](https://code.claude.com/docs/en/skills.md) | - | lý do bảng này tồn tại |
| F43 | Tải lên claude.ai / Skills API chỉ nhận 6 khoá của bản đặc tả chung | [Có](https://code.claude.com/docs/en/skills.md) | - | `portable/rules-to-tests/SKILL.md` |
| F44 | Khoá ngoài 6 khoá đó làm **hỏng hẳn** lượt tải lên, không bị bỏ qua | [Có](https://code.claude.com/docs/en/skills.md) | - | `portable/rules-to-tests/SKILL.md` |
| F45 | `claude --plugin-dir <đường-dẫn>` - nạp thử một phiên, lặp lại được | [Có](https://code.claude.com/docs/en/plugins/cli-reference.md) | - | README, cách 2 |
| F46 | Nạp cả một thư mục chứa nhiều plugin bằng `--plugin-dir` | [Có](https://code.claude.com/docs/en/plugins/cli-reference.md) | 2.1.265 | không dùng - một repo một plugin |
| F47 | `/reload-plugins` nạp lại sau khi sửa file | [Có](https://code.claude.com/docs/en/plugins/create.md) | - | README, cách 2 |
| F48 | `claude plugin validate <đường-dẫn> [--strict]` | [Có](https://code.claude.com/docs/en/plugins/cli-reference.md) | `--json`: 2.1.259 | CI, công việc `plugin-manifest` |
| F49 | `claude plugin validate --profile directory` - theo luật thư mục plugin | [Có](https://code.claude.com/docs/en/plugins/cli-reference.md) | - | CI, công việc `plugin-manifest` |
| F50 | `claude plugin eval` - ca kiểm ở `evals/<ca>/prompt.md` + `graders/*.md` | [Có](https://code.claude.com/docs/en/plugin-evals.md) | 2.1.269 | `evals/` - 5 ca |
| F51 | `claude plugin eval init` - lấy đúng khuôn thư mục `evals/` | [Có](https://code.claude.com/docs/en/plugin-evals.md) | 2.1.269 | dùng lúc dựng `evals/` |
| F52 | `~/.claude/skills/<tên>/` tự nạp thành plugin `<tên>@skills-dir` | [Có](https://code.claude.com/docs/en/plugins/cli-reference.md) | - | README, cách 3 |
| F53 | SKILL.md nên dưới 500 dòng; `description` tối đa 1024 ký tự | [Có](https://code.claude.com/docs/en/skills.md) | - | bài kiểm `skill-meta` canh |
| F54 | Cài một bước: `/plugin install <tên> --marketplace <owner>/<repo>` | [Có](https://code.claude.com/docs/en/plugins/create-marketplace.md) | 2.1.275 | README, mục cài đặt |
| F55 | `network.hosts` - khai những host plugin chạm tới | [Có](https://code.claude.com/docs/en/plugins/manifest-reference.md) | 2.1.328 | `plugin.json` khai `[]` |
| F56 | `${CLAUDE_PLUGIN_DATA}` - thư mục dữ liệu sống qua các lần cập nhật | [Có](https://code.claude.com/docs/en/plugins/components.md) | - | hook đọc qua `process.env.CLAUDE_PLUGIN_DATA` |
| F57 | Artifact được chia sẻ: đưa link cho Claude là Claude đọc được | [Có](https://code.claude.com/docs/en/artifacts.md) | - | không dùng |
| F58 | Tên máy chủ / công cụ đọc artifact (để gọi đích danh hay khai miễn hỏi) | **chưa xác nhận** | - | **không dùng** - xem cách thay thế bên dưới |
| F59 | Hook `UserPromptSubmit`: stdout thường được thêm vào ngữ cảnh của Claude (không hiện cho người dùng) | [Có](https://code.claude.com/docs/en/hooks.md) | - | không dùng |

---

## Năm chỗ tài liệu nói khác với trực giác - đọc trước khi sửa gói này

**1. `allowed-tools` không hạn chế gì cả.** Tài liệu: *"It does not restrict which tools are
available: every tool remains callable"*. Nó chỉ **miễn hỏi phép** trong lượt gọi skill. Muốn một
vai thật sự không sửa được code thì phải khai ở **file agent** (`tools:`), không phải ở skill.

Nhưng nói cho đủ: khai `tools:` chặn được **con agent đó**, không chặn được **phiên chính**. Không
có khoá nào ép một pha phải đi qua một agent cụ thể. Khoảng cách vai là luật của **quy trình**, không
phải của phần mềm - skill nói rõ điều đó thay vì giả vờ ngược lại.

**2. `${CLAUDE_SKILL_DIR}` không trỏ vào gốc plugin.** Nó trỏ vào **thư mục chứa SKILL.md**, tức
`skills/<tên>/`. Script của gói nằm ở `scripts/` cấp gốc, nên mọi lệnh trong gói dùng
`${CLAUDE_PLUGIN_ROOT}/scripts/…`. Dùng nhầm thì lệnh chạy sai đường dẫn mà không có gì đỏ.

**3. Không dùng `|| true` sau lệnh chèn.** Tài liệu quyền: *"a rule like `Bash(safe-cmd *)`
won't give it permission to run the command `safe-cmd && other-cmd`"* - lệnh ghép không được quy
tắc `Bash(… *)` phủ. Thay bằng cờ `--exit-zero` ngay trong script.

**4. Không ship được hook tắt sẵn.** Hook của plugin chạy **ngay khi plugin được bật**, và
*"There is no way to disable an individual hook while keeping it in the configuration"*. Nên hook
của repo này **tự im**: nó thoát 0 không in gì khi dự án chưa có thứ nó cần soát. Cách tắt hẳn là
tắt cả plugin. Mục "Hook làm gì, bật tắt thế nào" ở README nói rõ mốc tự im của repo này là gì.

**5. Skill chạy trong ngữ cảnh tách riêng có thể không mở được file của plugin.**
Đã thử thật: một skill khai `context: fork` chạy qua `claude --plugin-dir … -p "…"` báo
*"không mở được references/… - chưa được cấp quyền"*, vì thư mục plugin nằm ngoài thư mục làm việc.
Tài liệu không nói gì về chuyện này, nên nó được ghi là **quan sát được**, không phải luật.

Hệ quả cho cách viết: **luật then chốt phải nằm ngay trong thân SKILL.md**, không chỉ nằm sau một
liên kết.

**6. Lệnh trong thân skill phải đi qua `${CLAUDE_PLUGIN_ROOT}`; lệnh trong CI thì KHÔNG.**
Cài plugin rồi thì thư mục làm việc là **dự án của người dùng**, ở đó không có `scripts/`. Ngược
lại, CI của họ **không có plugin**, nên khối YAML mẫu giả định script đã được **chép vào repo của
họ**. Hai ngữ cảnh, hai cách viết - chỗ nào cũng nói rõ đang ở ngữ cảnh nào.

---

## Ba dòng không lấy từ trang tài liệu

**F52** (thư mục skill của người dùng tự nạp thành plugin) lấy từ phần trợ giúp của CLI
(`claude plugin init --help`, bản 2.1.333). **F55** (`network.hosts`) lấy từ thông báo
của `claude plugin validate`; trang manifest-reference chỉ nói `network` là một đối tượng.

Cả hai kiểm chứng được bằng một lệnh trên máy bạn, nhưng nếu bạn chỉ tin trang tài liệu thì đây là
hai dòng cần tự tra lại.

**F58** ngược lại: đọc thử link thiết kế trên máy cho thấy Claude Code đọc nó bằng một bộ công cụ có
tên riêng, nhưng trang tài liệu chỉ nói *"give Claude its URL"* (F57), không nêu tên công cụ nào. Nên
skill chỉ dặn "đưa link cho công cụ đọc artifact mà phiên này có", không gọi đích danh, không khai
miễn hỏi cho nó - người dùng sẽ được hỏi quyền ở lần đọc đầu.

---

## Cách kiểm lại bảng này

```bash
claude --version                      # phải ≥ phiên bản tối thiểu ở cột 4
claude plugin validate . --strict     # khoá lạ, thiếu metadata → thoát 1
claude plugin eval .                  # chạy bộ ca kiểm trong evals/
node --test "tests/*.test.mjs"        # bài kiểm của gói, gồm cả phép so bảng này với repo
```

Tài liệu của Claude Code đổi thì **cột 3 và cột 4** sai mà không có gì đỏ - đó là thứ không kiểm
được bằng máy, nên nó được ghi là nợ chứ không giả vờ đã canh. Cột 5 thì có máy canh.
Lần đối chiếu gần nhất: bản **v0.2.0**.
