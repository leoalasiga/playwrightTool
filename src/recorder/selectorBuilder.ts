function quote(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function testIdLocator(element: Element): string | null {
  const testId = element.getAttribute('data-testid');
  if (testId) return `page.getByTestId(${quote(testId)})`;

  for (const attribute of ['data-test', 'data-qa']) {
    const value = element.getAttribute(attribute);
    if (value) return `page.locator(${quote(`[${attribute}="${value.replace(/"/g, '\\"')}"]`)})`;
  }

  return null;
}

function roleLocator(element: Element): string | null {
  const tagName = element.tagName.toLowerCase();
  const text = normalizeText(element.textContent);

  if (!text) return null;

  if (tagName === 'button') {
    return `page.getByRole('button', { name: ${quote(text)} })`;
  }

  if (tagName === 'a' && element.hasAttribute('href')) {
    return `page.getByRole('link', { name: ${quote(text)} })`;
  }

  return null;
}

function labelTextForInput(element: Element): string | null {
  if (!(element instanceof element.ownerDocument.defaultView!.HTMLInputElement) &&
      !(element instanceof element.ownerDocument.defaultView!.HTMLTextAreaElement) &&
      !(element instanceof element.ownerDocument.defaultView!.HTMLSelectElement)) {
    return null;
  }

  const wrappingLabel = element.closest('label');
  if (wrappingLabel) {
    const text = normalizeText(wrappingLabel.textContent);
    if (text) return text;
  }

  const id = element.getAttribute('id');
  if (id) {
    const label = element.ownerDocument.querySelector(`label[for="${id.replace(/"/g, '\\"')}"]`);
    const text = normalizeText(label?.textContent);
    if (text) return text;
  }

  return null;
}

function formLocator(element: Element): string | null {
  const label = labelTextForInput(element);
  if (label) return `page.getByLabel(${quote(label)})`;

  const placeholder = element.getAttribute('placeholder');
  if (placeholder) return `page.getByPlaceholder(${quote(placeholder)})`;

  return null;
}

function cssIdentifier(value: string): string {
  if (/^-?[_a-zA-Z][-_a-zA-Z0-9]*$/.test(value)) {
    return value;
  }

  return value.replace(/[^-_a-zA-Z0-9]/g, (character) => `\\${character}`);
}

function cssPart(element: Element): string {
  const tagName = element.tagName.toLowerCase();
  const id = element.getAttribute('id');
  if (id) return `${tagName}#${cssIdentifier(id)}`;

  const classes = Array.from(element.classList).map((className) => `.${cssIdentifier(className)}`).join('');
  return `${tagName}${classes}`;
}

function cssPath(element: Element): string {
  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current.tagName.toLowerCase() !== 'body' && current.tagName.toLowerCase() !== 'html') {
    parts.unshift(cssPart(current));
    current = current.parentElement;
  }

  return parts.join(' > ');
}

export function buildLocatorExpression(element: Element): string {
  return testIdLocator(element)
    ?? roleLocator(element)
    ?? formLocator(element)
    ?? `page.locator(${quote(cssPath(element))})`;
}
