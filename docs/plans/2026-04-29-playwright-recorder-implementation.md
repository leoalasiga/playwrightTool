# Playwright Recorder Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Node.js TypeScript CLI that records browser clicks and form operations, then writes a runnable Playwright automation script.

**Architecture:** The CLI launches a headed Chromium session with Playwright, injects a page-side recorder, receives normalized actions through an exposed binding, and passes those actions to a deterministic script generator. Pure logic lives in small modules with unit tests; browser behavior is covered by an integration smoke test using a local fixture page.

**Tech Stack:** Node.js, TypeScript, Playwright, Commander, Vitest, jsdom, tsx.

---

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `src/types.ts`

**Step 1: Create project metadata and scripts**

Create `package.json`:

```json
{
  "name": "playwright-tool",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "bin": {
    "playwright-tool": "./dist/cli.js"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsx src/cli.ts",
    "test": "vitest run",
    "test:watch": "vitest",
    "record": "tsx src/cli.ts record"
  },
  "dependencies": {
    "commander": "^14.0.0",
    "playwright": "^1.56.0"
  },
  "devDependencies": {
    "@types/node": "^24.0.0",
    "jsdom": "^27.0.0",
    "tsx": "^4.20.0",
    "typescript": "^5.9.0",
    "vitest": "^4.0.0"
  }
}
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true,
    "sourceMap": true,
    "types": ["node"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["dist", "node_modules"]
}
```

Create `.gitignore`:

```gitignore
node_modules/
dist/
coverage/
scripts/
*.log
```

Create `src/types.ts`:

```ts
export type RecordedActionType = 'goto' | 'click' | 'fill' | 'select' | 'check' | 'uncheck';

export interface RecordedAction {
  type: RecordedActionType;
  url?: string;
  selector?: string;
  value?: string;
  timestamp: number;
}

export interface RecorderOptions {
  url: string;
  output: string;
  headless: boolean;
}
```

**Step 2: Install dependencies**

Run:

```bash
npm install
```

Expected: `package-lock.json` is created and dependencies install without errors.

**Step 3: Verify scaffold builds**

Run:

```bash
npm run build
```

Expected: TypeScript may fail because `src/cli.ts` does not exist yet. This is acceptable at this step.

**Step 4: Commit**

```bash
git add package.json package-lock.json tsconfig.json .gitignore src/types.ts
git commit -m "chore: scaffold typescript cli project"
```

---

### Task 2: Script Generator

**Files:**
- Create: `src/generator/playwrightScriptGenerator.ts`
- Create: `src/generator/playwrightScriptGenerator.test.ts`

**Step 1: Write failing tests**

Create `src/generator/playwrightScriptGenerator.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { generatePlaywrightScript } from './playwrightScriptGenerator.js';
import type { RecordedAction } from '../types.js';

describe('generatePlaywrightScript', () => {
  it('generates a runnable script with goto, fill, and click', () => {
    const actions: RecordedAction[] = [
      { type: 'goto', url: 'https://example.com', timestamp: 1 },
      { type: 'fill', selector: "page.getByLabel('Email')", value: 'a@example.com', timestamp: 2 },
      { type: 'click', selector: "page.getByRole('button', { name: 'Login' })", timestamp: 3 }
    ];

    const script = generatePlaywrightScript(actions);

    expect(script).toContain("import { chromium } from 'playwright';");
    expect(script).toContain("await page.goto('https://example.com');");
    expect(script).toContain("await page.getByLabel('Email').fill('a@example.com');");
    expect(script).toContain("await page.getByRole('button', { name: 'Login' }).click();");
  });

  it('escapes string values safely', () => {
    const actions: RecordedAction[] = [
      { type: 'goto', url: "https://example.com?q='x'", timestamp: 1 },
      { type: 'fill', selector: "page.locator('[name=\"note\"]')", value: "Bob's note", timestamp: 2 }
    ];

    const script = generatePlaywrightScript(actions);

    expect(script).toContain("await page.goto('https://example.com?q=\\'x\\'');");
    expect(script).toContain("await page.locator('[name=\"note\"]').fill('Bob\\'s note');");
  });
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/generator/playwrightScriptGenerator.test.ts
```

Expected: FAIL because `playwrightScriptGenerator.ts` does not exist.

**Step 3: Implement generator**

Create `src/generator/playwrightScriptGenerator.ts`:

```ts
import type { RecordedAction } from '../types.js';

function quote(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function actionToLine(action: RecordedAction): string | null {
  if (action.type === 'goto' && action.url) {
    return `  await page.goto(${quote(action.url)});`;
  }

  if (!action.selector) {
    return null;
  }

  switch (action.type) {
    case 'click':
      return `  await ${action.selector}.click();`;
    case 'fill':
      return `  await ${action.selector}.fill(${quote(action.value ?? '')});`;
    case 'select':
      return `  await ${action.selector}.selectOption(${quote(action.value ?? '')});`;
    case 'check':
      return `  await ${action.selector}.check();`;
    case 'uncheck':
      return `  await ${action.selector}.uncheck();`;
    default:
      return null;
  }
}

export function generatePlaywrightScript(actions: RecordedAction[]): string {
  const lines = actions
    .sort((a, b) => a.timestamp - b.timestamp)
    .map(actionToLine)
    .filter((line): line is string => line !== null);

  return [
    "import { chromium } from 'playwright';",
    '',
    'async function main() {',
    "  const browser = await chromium.launch({ headless: false });",
    '  const page = await browser.newPage();',
    '',
    ...lines,
    '',
    '  await browser.close();',
    '}',
    '',
    'main().catch((error) => {',
    '  console.error(error);',
    '  process.exit(1);',
    '});',
    ''
  ].join('\n');
}
```

**Step 4: Run test to verify it passes**

Run:

```bash
npm test -- src/generator/playwrightScriptGenerator.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/generator/playwrightScriptGenerator.ts src/generator/playwrightScriptGenerator.test.ts
git commit -m "feat: generate playwright scripts"
```

---

### Task 3: Selector Builder

**Files:**
- Create: `src/recorder/selectorBuilder.ts`
- Create: `src/recorder/selectorBuilder.test.ts`

**Step 1: Write failing tests**

Create tests for priority order:

```ts
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildLocatorExpression } from './selectorBuilder.js';

function elementFrom(html: string, selector: string): Element {
  const dom = new JSDOM(html);
  const element = dom.window.document.querySelector(selector);
  if (!element) throw new Error(`Missing test element: ${selector}`);
  return element;
}

describe('buildLocatorExpression', () => {
  it('prefers data-testid', () => {
    const element = elementFrom('<button data-testid="save-button">Save</button>', 'button');
    expect(buildLocatorExpression(element)).toBe("page.getByTestId('save-button')");
  });

  it('uses role and text for buttons', () => {
    const element = elementFrom('<button>Save</button>', 'button');
    expect(buildLocatorExpression(element)).toBe("page.getByRole('button', { name: 'Save' })");
  });

  it('uses label text for inputs', () => {
    const element = elementFrom('<label>Email <input /></label>', 'input');
    expect(buildLocatorExpression(element)).toBe("page.getByLabel('Email')");
  });

  it('falls back to a css locator', () => {
    const element = elementFrom('<main><section><span class="target"></span></section></main>', 'span');
    expect(buildLocatorExpression(element)).toBe("page.locator('main > section > span.target')");
  });
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/recorder/selectorBuilder.test.ts
```

Expected: FAIL because `selectorBuilder.ts` does not exist.

**Step 3: Implement selector builder**

Implement:

- `buildLocatorExpression(element: Element): string`
- `data-testid`, `data-test`, `data-qa` priority.
- Button/link role names.
- Label and placeholder support for inputs.
- CSS fallback with tag, id, and classes.

Keep string escaping in a small helper.

**Step 4: Run test to verify it passes**

Run:

```bash
npm test -- src/recorder/selectorBuilder.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/recorder/selectorBuilder.ts src/recorder/selectorBuilder.test.ts
git commit -m "feat: build playwright locators"
```

---

### Task 4: Event Normalization

**Files:**
- Create: `src/recorder/eventRecorder.ts`
- Create: `src/recorder/eventRecorder.test.ts`

**Step 1: Write failing tests**

Test that raw browser events normalize into `RecordedAction` objects:

```ts
import { describe, expect, it } from 'vitest';
import { normalizeDomEvent } from './eventRecorder.js';

describe('normalizeDomEvent', () => {
  it('normalizes click events', () => {
    expect(normalizeDomEvent({ kind: 'click', selector: "page.getByRole('button', { name: 'Save' })", timestamp: 1 })).toEqual({
      type: 'click',
      selector: "page.getByRole('button', { name: 'Save' })",
      timestamp: 1
    });
  });

  it('normalizes text input events as fill', () => {
    expect(normalizeDomEvent({ kind: 'input', selector: "page.getByLabel('Email')", value: 'a@example.com', inputType: 'text', timestamp: 2 })).toEqual({
      type: 'fill',
      selector: "page.getByLabel('Email')",
      value: 'a@example.com',
      timestamp: 2
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/recorder/eventRecorder.test.ts
```

Expected: FAIL because `eventRecorder.ts` does not exist.

**Step 3: Implement event normalization and injected script factory**

Implement:

- `RawRecordedDomEvent` type.
- `normalizeDomEvent(event): RecordedAction | null`.
- `createRecorderInitScript(): string` that installs capture-phase listeners for `click`, `input`, and `change`.
- The init script should call `window.__pwRecorderEmit(rawEvent)` when available.

Do not overfit debounce logic in version one; for fill actions, later repeated input events can overwrite earlier actions during collection if needed.

**Step 4: Run test to verify it passes**

Run:

```bash
npm test -- src/recorder/eventRecorder.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/recorder/eventRecorder.ts src/recorder/eventRecorder.test.ts
git commit -m "feat: normalize recorded browser events"
```

---

### Task 5: Browser Session

**Files:**
- Create: `src/recorder/browserSession.ts`
- Modify: `src/types.ts`

**Step 1: Define browser session behavior**

Create `recordBrowserSession(options)` that:

- Launches Chromium with `headless` from options.
- Creates a browser context.
- Exposes `__pwRecorderEmit`.
- Adds the init script before navigation.
- Pushes the initial `goto` action.
- Navigates to the input URL.
- Keeps the browser open until the caller aborts.
- Returns collected actions after shutdown.

**Step 2: Implement minimal code**

Use Playwright APIs:

```ts
import { chromium } from 'playwright';
import { createRecorderInitScript, normalizeDomEvent } from './eventRecorder.js';
import type { RecordedAction, RecorderOptions } from '../types.js';

export async function recordBrowserSession(options: RecorderOptions, signal: AbortSignal): Promise<RecordedAction[]> {
  const actions: RecordedAction[] = [{ type: 'goto', url: options.url, timestamp: Date.now() }];
  const browser = await chromium.launch({ headless: options.headless });
  const context = await browser.newContext();

  await context.exposeBinding('__pwRecorderEmit', (_source, rawEvent) => {
    const action = normalizeDomEvent(rawEvent);
    if (action) actions.push(action);
  });

  await context.addInitScript(createRecorderInitScript());
  const page = await context.newPage();

  try {
    await page.goto(options.url);
    await new Promise<void>((resolve) => {
      signal.addEventListener('abort', () => resolve(), { once: true });
    });
    return actions;
  } finally {
    await browser.close();
  }
}
```

**Step 3: Type-check**

Run:

```bash
npm run build
```

Expected: build may still fail because `src/cli.ts` does not exist. Any browser session type errors must be fixed now.

**Step 4: Commit**

```bash
git add src/recorder/browserSession.ts src/types.ts
git commit -m "feat: record browser sessions"
```

---

### Task 6: CLI

**Files:**
- Create: `src/cli.ts`

**Step 1: Implement CLI command**

Create:

```ts
#!/usr/bin/env node

import { Command } from 'commander';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { generatePlaywrightScript } from './generator/playwrightScriptGenerator.js';
import { recordBrowserSession } from './recorder/browserSession.js';

const program = new Command();

program
  .name('playwright-tool')
  .description('Record browser interactions and generate Playwright scripts.')
  .version('0.1.0');

program
  .command('record')
  .argument('<url>', 'URL to record')
  .option('-o, --out <path>', 'output script path', 'scripts/recorded.ts')
  .option('--headless', 'run browser in headless mode', false)
  .action(async (url: string, options: { out: string; headless: boolean }) => {
    const controller = new AbortController();

    process.once('SIGINT', () => {
      controller.abort();
    });

    console.log(`Recording ${url}`);
    console.log('Press Ctrl+C in this terminal to stop and write the script.');

    const actions = await recordBrowserSession({
      url,
      output: options.out,
      headless: options.headless
    }, controller.signal);

    if (actions.length <= 1) {
      throw new Error('No browser actions were recorded.');
    }

    const outputPath = resolve(options.out);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, generatePlaywrightScript(actions), 'utf8');
    console.log(`Wrote ${outputPath}`);
  });

await program.parseAsync();
```

**Step 2: Run build**

Run:

```bash
npm run build
```

Expected: PASS.

**Step 3: Commit**

```bash
git add src/cli.ts
git commit -m "feat: add recorder cli"
```

---

### Task 7: Integration Smoke Test

**Files:**
- Create: `src/recorder/integrationSmoke.test.ts`
- Modify: `src/recorder/browserSession.ts` if needed for automation-friendly shutdown.

**Step 1: Write smoke test**

Create a test that:

- Starts a tiny local HTTP server.
- Launches the recorder in headless mode.
- Uses the opened Playwright page to fill an input and click a button.
- Aborts the session.
- Asserts actions include `goto`, `fill`, and `click`.

If direct page access is needed, extend `recordBrowserSession` with an internal optional `onPage` callback for tests.

**Step 2: Run smoke test**

Run:

```bash
npm test -- src/recorder/integrationSmoke.test.ts
```

Expected: PASS.

**Step 3: Run full verification**

Run:

```bash
npm test
npm run build
```

Expected: PASS.

**Step 4: Commit**

```bash
git add src/recorder/integrationSmoke.test.ts src/recorder/browserSession.ts
git commit -m "test: cover recorder browser flow"
```

---

### Task 8: README Usage

**Files:**
- Create: `README.md`

**Step 1: Document usage**

Include:

- Install command.
- Browser install command: `npx playwright install chromium`.
- Recording command.
- Stop behavior.
- Generated script location.
- Current limitations.

**Step 2: Verify docs match CLI**

Run:

```bash
npm run build
npm test
```

Expected: PASS.

**Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add recorder usage"
```

---

## Final Verification

Run:

```bash
npm run build
npm test
node dist/cli.js --help
```

Expected:

- TypeScript build passes.
- Unit and integration tests pass.
- CLI help prints `playwright-tool` commands.

