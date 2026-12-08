# Requirements Document

**Project:** MarkWA (working name), a Markdown ⇄ WhatsApp text converter
**Stack target:** React + Vite + TypeScript, static site, no backend

## Introduction

MarkWA is a single-page website where a user pastes text in one format and instantly gets it in the other: standard Markdown to WhatsApp formatting, or WhatsApp formatting back to Markdown. It is used by one person at a time in the browser. All processing happens client-side and no text leaves the device.

WhatsApp uses its own syntax that looks like Markdown but is not the same (`*bold*` instead of `**bold**`, `_italic_` instead of `*italic*`, no headings, no labelled links). The core value of the site is getting these differences right, including WhatsApp's rule that a format marker pair must open and close on the same line.

## Glossary

- **Markdown (MD)**: CommonMark plus GitHub-flavoured strikethrough and tables (GFM), as typically produced by editors and AI chat tools.
- **WhatsApp formatting (WA)**: The inline and block syntax WhatsApp renders: `*bold*`, `_italic_`, `~strike~`, `` `inline code` ``, ` ```monospace``` `, `- ` or `* ` bullets, `1. ` numbered lists, `> ` quotes.
- **Marker pair**: An opening and closing format character (for example `*...*`).
- **Same-block rule**: A WA marker pair only renders if both markers are on the same line (no newline between them).
- **Lossy construct**: Markdown with no WA equivalent (headings, links, images, tables, horizontal rules, nested lists beyond one level).
- **Converter core**: The pure TypeScript module that performs conversion, independent of React.
- **Preview**: A rendering of the WA output styled like a WhatsApp message bubble.
- **Warning**: A non-blocking notice that a construct was approximated or could not be represented.

## Requirements

### REQ-1 Convert Markdown to WhatsApp

**User Story:** As a user, I want to paste Markdown and get WhatsApp-ready text, so that I can send formatted messages without fixing syntax by hand.

#### Acceptance Criteria

1. WHEN the direction is MD → WA and the user enters text, THE converter SHALL output WA text where `**x**` and `__x__` become `*x*`, `*x*` and `_x_` become `_x_`, `~~x~~` becomes `~x~`.
2. THE converter SHALL map inline code to `` `x` `` and fenced code blocks to ` ```...``` `.
3. THE converter SHALL map bullet lists to `- ` items, ordered lists to `N. ` items (preserving the start number), and blockquotes to `> ` lines.
4. THE converter SHALL preserve blank lines between paragraphs.
5. IF Markdown contains nested emphasis (for example bold containing italic), THEN THE converter SHALL output nested WA markers (for example `*_x_*`).

### REQ-2 Convert WhatsApp to Markdown

**User Story:** As a user, I want to paste a WhatsApp message and get Markdown, so that I can reuse it in docs, notes, or websites.

#### Acceptance Criteria

1. WHEN the direction is WA → MD, THE converter SHALL output `*x*` as `**x**`, `_x_` as `*x*`, `~x~` as `~~x~~`, and WA code and monospace as Markdown inline code and fenced blocks.
2. THE converter SHALL recognise a marker pair only when it follows WA's rules: the opening marker is at the start of the line or after whitespace or punctuation, is followed by a non-space character, and the closing marker is preceded by a non-space character.
3. IF a marker has no valid partner, THEN THE converter SHALL treat it as literal text and escape it in the Markdown output.
4. THE converter SHALL NOT interpret formatting inside inline code or monospace blocks.
5. THE converter SHALL escape characters in plain WA text that Markdown would otherwise interpret (for example a leading `#`, `[x](y)`, `snake_case_name`).

### REQ-3 Same-block rule safety

**User Story:** As a user, I want bold or italic text that spans several lines to still render in WhatsApp, so that my message isn't left with stray asterisks.

#### Acceptance Criteria

1. WHEN a Markdown emphasis span contains a line break, THE converter SHALL close and reopen the WA markers on each line (`**a\nb**` → `*a*\n*b*`).
2. IF a marker would be adjacent to whitespace on its inside edge, THEN THE converter SHALL move the whitespace outside the markers (`**a **` → `*a* `).
3. IF an emphasis span would be empty after trimming, THEN THE converter SHALL omit the markers.
4. FOR ALL WA output, THE converter SHALL guarantee that no marker pair crosses a newline.

### REQ-4 Handling of unsupported Markdown

**User Story:** As a user, I want predictable results for headings, links, tables and other constructs WhatsApp can't show, so that nothing important silently disappears.

#### Acceptance Criteria

1. THE converter SHALL convert headings per the selected option: bold line (default), bold uppercase, or plain text.
2. THE converter SHALL convert `[text](url)` per the selected option: `text (url)` (default), URL only, or text only; IF text equals the URL, THEN THE converter SHALL output the URL once.
3. THE converter SHALL convert images per the selected option: `alt (url)` (default) or drop.
4. THE converter SHALL convert tables per the selected option: monospace block (default), list, or drop.
5. THE converter SHALL convert horizontal rules per the selected option: a short divider line (default) or drop.
6. WHEN any lossy conversion is applied, THE converter SHALL emit one warning per construct type with the line number of its first occurrence.

### REQ-5 Live conversion and direction control

**User Story:** As a user, I want output to update as I type and to switch direction easily, so that I can iterate quickly.

#### Acceptance Criteria

1. WHEN the input or options change, THE app SHALL update the output within 100 ms for inputs up to 10,000 characters.
2. THE app SHALL provide a direction toggle between MD → WA and WA → MD.
3. WHEN the user activates "Swap", THE app SHALL move the current output into the input and reverse the direction.
4. THE app SHALL show the active direction in text, not by colour alone.

### REQ-6 WhatsApp preview

**User Story:** As a user, I want to see how my message will look in WhatsApp, so that I can check it before sending.

#### Acceptance Criteria

1. THE app SHALL render a preview of the WA text (the output in MD → WA, the input in WA → MD) styled as a message bubble.
2. THE preview SHALL render bold, italic, strikethrough, inline code, monospace blocks, lists and quotes using the same parser that WA → MD uses.
3. THE preview SHALL render text as React elements and SHALL NOT inject raw HTML.
4. IF the text contains markers that do not form valid pairs, THEN THE preview SHALL show them literally.

### REQ-7 Copy and clear

**User Story:** As a user, I want one-click copy of the result, so that I can paste it straight into WhatsApp or a document.

#### Acceptance Criteria

1. WHEN the user activates "Copy output", THE app SHALL place the output text on the clipboard and show a confirmation for at least 1.5 seconds.
2. IF the Clipboard API is unavailable or denied, THEN THE app SHALL fall back to selecting the output text and instruct the user to copy manually.
3. THE app SHALL provide a "Clear" action that empties the input.

### REQ-8 Conversion options

**User Story:** As a user, I want to choose how lossy constructs are handled, so that the output suits my message.

#### Acceptance Criteria

1. THE app SHALL expose the options in REQ-4 plus bullet marker (`-` or `*`) and "protect literal markers" (on/off) in a collapsible options panel.
2. THE app SHALL apply option changes to the current output immediately.
3. WHERE "protect literal markers" is on, THE converter SHALL insert a zero-width space inside literal marker characters that would otherwise form an unintended pair in WA output.

### REQ-9 Persistence

**User Story:** As a user, I want my text and settings remembered, so that a page refresh doesn't lose my work.

#### Acceptance Criteria

1. THE app SHALL save input text, direction and options in `localStorage` on change (debounced).
2. WHEN the app loads, THE app SHALL restore saved state; IF storage is unavailable or corrupt, THEN THE app SHALL start with defaults without showing an error.
3. THE app SHALL provide a "Reset all" action that clears saved state.

### REQ-10 Privacy

**User Story:** As a user, I want assurance that my messages stay on my device, so that I can paste private text.

#### Acceptance Criteria

1. THE app SHALL perform all conversion in the browser.
2. THE app SHALL make no network requests after the initial page load, and SHALL NOT include analytics or third-party scripts.
3. THE app SHALL state this behaviour in the page footer.

### REQ-11 Usability and accessibility

**User Story:** As a user on a phone or desktop, I want a clear, accessible interface, so that I can use it anywhere.

#### Acceptance Criteria

1. THE layout SHALL be two panes side by side at ≥ 768 px width and stacked below that, with no horizontal page scroll at 360 px.
2. THE app SHALL support light and dark mode following the system setting.
3. THE app SHALL be fully operable by keyboard, with visible focus, labelled controls, and WCAG AA colour contrast.
4. THE warnings list SHALL be announced to screen readers through an `aria-live="polite"` region.

### REQ-12 Robustness

**User Story:** As a user, I want the app to cope with odd input, so that it never freezes or crashes.

#### Acceptance Criteria

1. THE converter SHALL never throw on any string input; on internal failure it SHALL return the input unchanged with an error warning.
2. THE converter SHALL handle input up to 100,000 characters without freezing the UI for more than 500 ms.
3. THE converter SHALL normalise `\r\n` to `\n`.
4. IF the input is empty, THEN THE app SHALL show empty output and no warnings.

## Non-Functional Requirements

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-1 | Initial load, gzip, over 4G | < 150 KB JS, < 2 s |
| NFR-2 | Browser support | Last 2 versions of Chrome, Firefox, Safari, Edge; iOS Safari and Android Chrome |
| NFR-3 | Test coverage of converter core | ≥ 90% lines, with golden fixtures for every mapping |
| NFR-4 | Hosting | Static files only |
| NFR-5 | Licence of dependencies | MIT/BSD/ISC only |

## Out of Scope (v1)

- Sending messages to WhatsApp or any API integration
- Rich-text (WYSIWYG) editor input; HTML ⇄ WA conversion
- Accounts, cloud sync, sharing links
- Telegram, Slack, Discord or other chat dialects (design should leave room for them)
- Full-fidelity round trip for lossy constructs
- Native mobile app

## Assumptions

1. WhatsApp's marker rules in this document match current WhatsApp (iOS, Android, Web). They are not formally published, so task 1.3 verifies them on real devices before the parser is finalised.
2. The default bullet marker `-` is safe because `*` doubles as the bold marker.
3. The UI language is English for v1; strings are kept in one module so another language can be added later.
