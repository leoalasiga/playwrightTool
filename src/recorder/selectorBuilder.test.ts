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
