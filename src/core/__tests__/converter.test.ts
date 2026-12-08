import { describe, expect, it } from 'vitest';
import { mdToWa, parseWa, waToMd } from '../index';

describe('mdToWa — golden fixtures & REQ-1/3/4/8', () => {
  it('converts bold, italic, strikethrough, and nested emphasis', () => {
    expect(mdToWa('**bold** and *it* and ~~old~~').output).toBe(
      '*bold* and _it_ and ~old~'
    );
    expect(mdToWa('__bold__ and _italic_').output).toBe('*bold* and _italic_');
    expect(mdToWa('***both***').output).toBe('*_both_*');
    expect(mdToWa('**hello *world*!**').output).toBe('*hello _world_!*');
  });

  it('converts inline code and fenced code blocks', () => {
    expect(mdToWa('Use `npm test` now').output).toBe('Use `npm test` now');
    expect(mdToWa('```ts\nconst x = 1;\n```').output).toBe(
      '```\nconst x = 1;\n```'
    );
  });

  it('converts lists (preserving ordered start) and blockquotes', () => {
    expect(mdToWa('- a\n- b').output).toBe('- a\n- b');
    expect(mdToWa('- a\n- b', { bulletMarker: '*' }).output).toBe('* a\n* b');
    expect(mdToWa('3. third\n4. fourth').output).toBe('3. third\n4. fourth');
    expect(mdToWa('> line one\n> line two').output).toBe(
      '> line one\n> line two'
    );
  });

  it('preserves blank lines between paragraphs', () => {
    expect(mdToWa('Para one.\n\nPara two.').output).toBe(
      'Para one.\n\nPara two.'
    );
  });

  it('enforces the same-block / same-line rule (REQ-3)', () => {
    expect(mdToWa('**line one\nline two**').output).toBe(
      '*line one*\n*line two*'
    );
    expect(mdToWa('**padded **x').output).toBe('*padded* x');
    expect(mdToWa('x** leading**').output).toBe('x *leading*');
    expect(mdToWa('**a **').output).toBe('*a*');
    expect(mdToWa('**   **').output).toBe('');
    expect(mdToWa('keep `**padded **` intact').output).toBe(
      'keep `**padded **` intact'
    );
  });

  it('handles headings per option and emits warning with line number', () => {
    const resBold = mdToWa('# Title');
    expect(resBold.output).toBe('*Title*');
    expect(resBold.warnings).toHaveLength(1);
    expect(resBold.warnings[0].code).toBe('HEADING_APPROXIMATED');
    expect(resBold.warnings[0].line).toBe(1);

    expect(mdToWa('## Title', { headings: 'bold-uppercase' }).output).toBe(
      '*TITLE*'
    );
    expect(mdToWa('### Title', { headings: 'plain' }).output).toBe('Title');
  });

  it('handles links per option and outputs bare matching URL once', () => {
    const res = mdToWa('[site](https://a.id)');
    expect(res.output).toBe('site (https://a.id)');
    expect(res.warnings[0].code).toBe('LINK_APPROXIMATED');

    expect(mdToWa('[site](https://a.id)', { links: 'url-only' }).output).toBe(
      'https://a.id'
    );
    expect(mdToWa('[site](https://a.id)', { links: 'text-only' }).output).toBe(
      'site'
    );
    const same = mdToWa('[https://a.id](https://a.id)');
    expect(same.output).toBe('https://a.id');
    expect(same.warnings).toHaveLength(0);
  });

  it('handles images, tables, horizontal rules, and raw HTML', () => {
    expect(mdToWa('![logo](https://a.id/i.png)').output).toBe(
      'logo (https://a.id/i.png)'
    );
    expect(
      mdToWa('![logo](https://a.id/i.png)', { images: 'drop' }).output
    ).toBe('');

    const mdTable = '| Name | Role |\n| --- | --- |\n| Ada | Eng |';
    const tblMono = mdToWa(mdTable);
    expect(tblMono.output).toContain('```');
    expect(tblMono.output).toContain('Ada');
    expect(tblMono.warnings[0].code).toBe('TABLE_APPROXIMATED');

    expect(mdToWa(mdTable, { tables: 'list' }).output).toBe(
      '- Name: Ada, Role: Eng'
    );
    expect(mdToWa(mdTable, { tables: 'drop' }).output).toBe('');

    expect(mdToWa('---').output).toBe('────────');
    expect(mdToWa('---', { horizontalRule: 'drop' }).output).toBe('');

    const htmlRes = mdToWa('Hello <b>world</b>');
    expect(htmlRes.output).toBe('Hello world');
    expect(htmlRes.warnings.some((w) => w.code === 'HTML_STRIPPED')).toBe(true);
  });

  it('protects literal markers with zero-width space when enabled (REQ-8.3)', () => {
    const protectedRes = mdToWa('\\*not bold\\*', {
      protectLiteralMarkers: true,
    });
    expect(protectedRes.output).toContain('\u200B');
    const parsed = parseWa(protectedRes.output);
    expect(parsed.blocks[0]).toMatchObject({
      type: 'paragraph',
      children: [{ type: 'text' }],
    });
  });

  it('normalises CRLF and returns empty for empty input', () => {
    expect(mdToWa('')).toEqual({ output: '', warnings: [] });
    expect(mdToWa('**a\r\nb**').output).toBe('*a*\n*b*');
  });
});

describe('waToMd & parseWa — golden fixtures & REQ-2', () => {
  it('converts WA inline syntax to Markdown', () => {
    expect(waToMd('*b* _i_ ~s~').output).toBe('**b** *i* ~~s~~');
    expect(waToMd('*_bold italic_*').output).toBe('***bold italic***');
    expect(waToMd('`*not bold*`').output).toBe('`*not bold*`');
  });

  it('escapes unmatched markers and Markdown-special plain text', () => {
    expect(waToMd('snake_case_name').output).toBe('snake\\_case\\_name');
    expect(waToMd('*unclosed').output).toBe('\\*unclosed');
    expect(waToMd('# not a heading').output).toBe('\\# not a heading');
    expect(waToMd('[x](y)').output).toBe('\\[x\\](y)');
  });

  it('respects same-line rule and empty marker pairs', () => {
    expect(waToMd('*halo\ndunia*').output).toBe('\\*halo\ndunia\\*');
    expect(waToMd('** __').output).toBe('\\*\\* \\_\\_');
  });

  it('handles blocks: bullets, ordered lists, quotes, monospace', () => {
    expect(waToMd('* item 1\n* item 2').output).toBe('- item 1\n- item 2');
    expect(waToMd('3. three\n4. four').output).toBe('3. three\n4. four');
    expect(waToMd('> quoted *bold*').output).toBe('> quoted **bold**');
    expect(waToMd('```\nconst a = 1;\n```').output).toBe(
      '```\nconst a = 1;\n```'
    );
  });

  it('handles round-trip WA -> MD -> WA for supported syntax', () => {
    const waSample = [
      '*Bold* and _italic_ and ~strike~ and `code`',
      '',
      '- item one',
      '- item two',
      '',
      '2. second',
      '3. third',
      '',
      '> a quote with *emphasis*',
      '',
      '```',
      'plain monospace',
      '```',
    ].join('\n');

    const md = waToMd(waSample).output;
    const roundTripped = mdToWa(md).output;
    expect(roundTripped).toBe(waSample);
  });

  it('handles 10,000-character and 100,000-character inputs cleanly in both directions (REQ-5, REQ-12)', () => {
    const mediumMd = ('**bold** and *italic* and `code` paragraph.\n\n').repeat(230);
    expect(mediumMd.length).toBeGreaterThan(10000);
    const medStart = performance.now();
    const medRes = mdToWa(mediumMd);
    expect(medRes.output.length).toBeGreaterThan(0);
    expect(performance.now() - medStart).toBeLessThan(250);

    const hugeMd = ('**bold** and *italic* and `code` paragraph.\n\n').repeat(2250);
    expect(hugeMd.length).toBeGreaterThan(100000);
    const mdRes = mdToWa(hugeMd);
    expect(mdRes.output.length).toBeGreaterThan(0);
    expect(mdRes.warnings).toHaveLength(0);

    const hugeWa = ('*bold* and _italic_ and `code` line\n').repeat(2800);
    expect(hugeWa.length).toBeGreaterThan(100000);
    const waStart = performance.now();
    const waRes = waToMd(hugeWa);
    const waElapsed = performance.now() - waStart;
    expect(waRes.output.length).toBeGreaterThan(0);
    expect(waElapsed).toBeLessThan(250);
  });
});
