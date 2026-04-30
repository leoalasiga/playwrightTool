# playwright-tool

一个用于生成 Playwright 自动化脚本的 TypeScript 工具项目。

当前版本已经实现：

- 根据录制动作生成可运行的 Playwright 脚本
- 根据 DOM 元素生成 Playwright locator 表达式
- TypeScript 构建和 Vitest 测试

录制浏览器操作的 CLI 还没有实现完成，`src/cli.ts` 目前不存在。因此 `npm run record` 和 `playwright-tool record` 还不能正常使用。

## 安装

```bash
npm install
```

如果后续使用浏览器录制功能，需要安装 Chromium：

```bash
npx playwright install chromium
```

## 构建

```bash
npm run build
```

构建产物会输出到 `dist/`。

## 测试

```bash
npm test
```

## 当前可用的代码能力

### 生成 Playwright 脚本

`generatePlaywrightScript` 接收一组 `RecordedAction`，返回一段可以运行的 Playwright 脚本字符串。

```ts
import { generatePlaywrightScript } from './src/generator/playwrightScriptGenerator.js';
import type { RecordedAction } from './src/types.js';

const actions: RecordedAction[] = [
  { type: 'goto', url: 'https://example.com', timestamp: 1 },
  { type: 'fill', selector: "page.getByLabel('Email')", value: 'a@example.com', timestamp: 2 },
  { type: 'click', selector: "page.getByRole('button', { name: 'Login' })", timestamp: 3 }
];

const script = generatePlaywrightScript(actions);
console.log(script);
```

生成的脚本会包含：

- `chromium.launch({ headless: false })`
- `page.goto(...)`
- `locator.fill(...)`
- `locator.click(...)`
- `browser.close()`

### 生成 locator 表达式

`buildLocatorExpression` 根据 DOM 元素生成 Playwright locator 表达式。优先级如下：

1. `data-testid`
2. `data-test` / `data-qa`
3. button/link 的 role + text
4. input/select/textarea 的 label
5. placeholder
6. CSS fallback

## 计划中的 CLI 用法

录制 CLI 完成后，目标用法是：

```bash
npm run record -- https://example.com --out scripts/recorded.ts
```

或者构建后使用：

```bash
node dist/cli.js record https://example.com --out scripts/recorded.ts
```

当前这些命令还不可用，因为浏览器会话录制和 CLI 入口还没有实现。

## 开源协议

本项目使用 MIT License，详见 [LICENSE](./LICENSE)。
