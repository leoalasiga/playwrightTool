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
