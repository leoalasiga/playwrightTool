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
