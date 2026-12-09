export const STRINGS = {
  brand: 'MarkWA',
  hero: {
    headline: 'Translate between Markdown and WhatsApp without broken asterisks.',
    subline:
      'Paste notes, announcements, or chat messages. Formatting stays on a single line so WhatsApp renders every span cleanly.',
  },
  nav: {
    preview: 'Message preview',
    reference: 'Syntax guide',
  },
  direction: {
    label: 'Conversion direction',
    mdToWa: 'Markdown to WhatsApp',
    waToMd: 'WhatsApp to Markdown',
    swap: 'Swap',
    swapTitle: 'Move output into input and reverse direction',
  },
  editor: {
    mdInputLabel: 'Markdown',
    waInputLabel: 'WhatsApp',
    mdOutputLabel: 'Markdown result',
    waOutputLabel: 'WhatsApp result',
    mdPlaceholder:
      'Write or paste Markdown here...\n\nExample:\n# Announcement\n**Bold**, *italic*, ~~strike~~, and [links](https://example.com)',
    waPlaceholder:
      'Write or paste a WhatsApp message here...\n\nExample:\n*Bold*, _italic_, ~strike~, and `inline code`',
    outputEmptyPlaceholder: 'Your converted text appears here as you type.',
    clear: 'Clear input',
    copy: 'Copy output',
    copied: 'Copied output',
    copyFallbackHint:
      'Clipboard access is unavailable. The output is selected — press Ctrl+C or Cmd+C to copy.',
    loadSample: 'Try an example',
  },
  importFile: {
    button: 'Import file',
    buttonTitle: 'Import a .md, .markdown, or .txt file',
    promptTitle: 'Is this text WhatsApp or Markdown?',
    promptBody:
      'Choose how this .txt file is formatted so MarkWA converts it in the right direction.',
    choiceWa: 'WhatsApp',
    choiceWaHint: 'Convert to Markdown',
    choiceMd: 'Markdown',
    choiceMdHint: 'Convert to WhatsApp',
    cancel: 'Cancel',
    dismissError: 'Dismiss',
    unsupportedError:
      'Unsupported file type. Please choose a Markdown (.md, .markdown) or text (.txt) file.',
    tooLargeError: 'This file is larger than 5 MB. Please import a smaller text file.',
    readError: 'Could not read that file. Please check permissions and try again.',
  },
  options: {
    toggle: 'Options',
    heading: 'Formatting options',
    subtitle:
      'Decide how Markdown features that WhatsApp does not support should be converted.',
    waToMdNote:
      'These rules apply when converting Markdown to WhatsApp. Switch direction to see them in action.',
    headings: {
      label: 'Headings',
      bold: 'Bold (*Title*)',
      boldUppercase: 'Bold uppercase (*TITLE*)',
      plain: 'Plain text',
    },
    links: {
      label: 'Links',
      textAndUrl: 'Label and URL',
      urlOnly: 'URL only',
      textOnly: 'Label only',
    },
    images: {
      label: 'Images',
      altAndUrl: 'Alt text and URL',
      drop: 'Remove',
    },
    tables: {
      label: 'Tables',
      monospace: 'Monospace block',
      list: 'Bulleted list',
      drop: 'Remove',
    },
    horizontalRule: {
      label: 'Horizontal dividers',
      line: 'Short line (────────)',
      drop: 'Remove',
    },
    bulletMarker: {
      label: 'Bullet character',
      dash: 'Dash (-)',
      asterisk: 'Asterisk (*)',
    },
    protectLiteralMarkers: {
      label: 'Protect literal markers',
      description:
        'Adds an invisible zero-width space (U+200B) inside literal *, _, ~, and ` characters so WhatsApp does not pair them into unintended formatting.',
    },
  },
  warnings: {
    heading: 'Adjusted for WhatsApp',
    linePrefix: 'Line',
  },
  preview: {
    heading: 'WhatsApp preview',
    chatTitle: 'Message preview',
    subtitleOutput: 'How your converted text will look inside a WhatsApp chat.',
    subtitleInput: 'How your pasted WhatsApp text renders inside a chat.',
    emptyTitle: 'Start with your own text or load an example',
    emptyDescription:
      'Type or paste above to check bold, italic, code blocks, lists, and unmatched markers before you send.',
  },
  reference: {
    heading: 'How WhatsApp formatting differs from Markdown',
    sameLineRuleTitle: 'The same-line rule',
    sameLineRuleBody:
      'WhatsApp only formats a span when the opening and closing markers sit on the same line with no spaces hugging the inside edges. MarkWA splits multi-line spans automatically and moves stray edge spaces outside the markers.',
    columns: {
      format: 'Format',
      markdown: 'Markdown',
      whatsapp: 'WhatsApp',
      notes: 'Details',
    },
    rows: [
      { format: 'Bold', markdown: '**text** or __text__', whatsapp: '*text*', notes: 'Single asterisk on each side' },
      { format: 'Italic', markdown: '*text* or _text_', whatsapp: '_text_', notes: 'Underscores only' },
      { format: 'Strikethrough', markdown: '~~text~~', whatsapp: '~text~', notes: 'Single tilde on each side' },
      { format: 'Bold and italic', markdown: '***text***', whatsapp: '*_text_*', notes: 'Close inner marker before outer' },
      { format: 'Inline code', markdown: '`code`', whatsapp: '`code`', notes: 'Markers inside are left literal' },
      { format: 'Monospace block', markdown: '```lang\\ncode\\n```', whatsapp: '```\\ncode\\n```', notes: 'Language label is removed' },
      { format: 'Bulleted list', markdown: '- item or * item', whatsapp: '- item or * item', notes: 'Dash avoids colliding with bold' },
      { format: 'Numbered list', markdown: '1. item', whatsapp: '1. item', notes: 'Starting number is kept' },
      { format: 'Blockquote', markdown: '> quote', whatsapp: '> quote', notes: 'Requires a space after >' },
    ],
  },
  footer: {
    privacy:
      'All conversion runs locally in your browser. Nothing you paste leaves this device, and no analytics or network requests run after the page loads.',
    resetAll: 'Reset all',
    themeLabel: 'Appearance',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
  },
  samples: {
    md: `# Weekly Release Notes

We just shipped **version 2.4** with *faster sync* and ~~legacy polling~~ removed.

**Important reminder:
Make sure every team updates before Friday.**

- Fixed \`snake_case_name\` escaping in chat exports
- Added support for [release docs](https://example.com/docs)
- Preserved nested ***bold italic*** emphasis

> Keep each formatted span on a single line so WhatsApp renders every marker cleanly.

| Area | Status | Owner |
| --- | --- | --- |
| Parser | Ready | Nadia |
| Preview | Ready | Bram |`,
    wa: `*Weekly Release Notes*

We just shipped *version 2.4* with _faster sync_ and ~legacy polling~ removed.

*Important reminder:*
*Make sure every team updates before Friday.*

- Fixed \`snake_case_name\` escaping in chat exports
- Shared docs at https://example.com/docs
- Preserved nested *_bold italic_* emphasis

> Keep each formatted span on a single line so WhatsApp renders every marker cleanly.

\`\`\`
Area    | Status | Owner
--------+--------+------
Parser  | Ready  | Nadia
Preview | Ready  | Bram
\`\`\``,
  },
} as const;
