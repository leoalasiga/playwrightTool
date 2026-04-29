# Playwright Recorder Design

Date: 2026-04-29

## Goal

Build a local CLI tool that records browser interactions and generates a Playwright script. The generated script can later be used for RPA-style automation.

The first version should prioritize a dependable end-to-end path:

1. Start recording from a target URL.
2. Let the user interact with a visible Chromium browser.
3. Capture common UI actions.
4. Generate a readable TypeScript Playwright script.

## Recommended Approach

Use a hybrid recorder:

- Playwright owns browser launch, browser context, navigation, and script execution.
- A lightweight page-side recorder captures DOM events.
- A Node.js CLI coordinates the recording session and writes the generated script.

This gives more control than wrapping Playwright codegen directly, while keeping the first version smaller than a full browser-extension recorder.

## CLI Shape

Initial command:

```bash
playwright-tool record https://example.com --out scripts/example.spec.ts
```

The command opens Chromium in headed mode. The user performs the browser flow normally, then stops recording from the terminal with `Ctrl+C`. The CLI writes the Playwright script to the configured output path.

## Recorded Actions

Version one records:

- Initial `page.goto(url)`.
- Click actions.
- Text input and textarea fills.
- Select dropdown changes.
- Checkbox and radio state changes.
- Basic navigation waits after actions that trigger page changes.

Screenshot support can be included as an optional CLI flag later, but it is not required for the first usable recorder.

## Selector Strategy

Generated locators should prefer stable and readable selectors:

1. Test attributes: `data-testid`, `data-test`, `data-qa`.
2. Role and accessible name where practical: `getByRole(...)`.
3. Form affordances: label, placeholder, input name.
4. Text locators for links and buttons when reasonably unique.
5. CSS selector path as a fallback.

The selector builder should return a locator expression string plus metadata about confidence, so future versions can surface low-confidence selectors.

## Generated Script

The generated script should be a standalone TypeScript file:

```ts
import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  await page.goto('https://example.com');
  await page.getByRole('button', { name: 'Login' }).click();

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

Generated code should be deterministic, formatted, and easy to edit by hand.

## Architecture

```text
src/
  cli.ts
  recorder/
    browserSession.ts
    eventRecorder.ts
    selectorBuilder.ts
  generator/
    playwrightScriptGenerator.ts
  types.ts
```

Responsibilities:

- `cli.ts`: parse arguments, start recording, handle shutdown, write output.
- `browserSession.ts`: launch Chromium, create context/page, inject recorder.
- `eventRecorder.ts`: install browser-side event listeners and expose captured events.
- `selectorBuilder.ts`: convert DOM elements into Playwright locator expressions.
- `playwrightScriptGenerator.ts`: convert recorded actions into TypeScript script text.
- `types.ts`: shared event and action types.

## Error Handling

The CLI should fail with clear messages for:

- Missing URL.
- Invalid output path.
- Browser launch failure.
- Recorder injection failure.
- No recorded actions.

If an action cannot produce a strong selector, the recorder should still generate a CSS fallback so the session is not lost.

## Testing

Start with focused tests for the highest-risk pure logic:

- Selector generation priority.
- Script generation escaping and formatting.
- Event-to-action normalization.

Add an integration smoke test after the CLI skeleton exists:

- Start a local fixture page.
- Record a simple flow.
- Assert that the output script includes `goto`, `fill`, and `click`.

## Non-Goals For Version One

- Chrome extension UI.
- Visual timeline editor.
- Full iframe support.
- Multi-tab recording.
- Assertion generation.
- Secret redaction.
- Advanced waits based on app-specific network calls.

