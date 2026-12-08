import React from 'react';

/**
 * Renders the Coach's Markdown as normal formatted text (titles, bold, lists, links, tables, quotes, code).
 * It builds React elements only (never raw HTML) and links are limited to http, https and mailto.
 */

const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

const inline = (text: string, keyPrefix: string): React.ReactNode[] => {
  const nodes: React.ReactNode[] = [];
  // Order matters: code first so its content is never formatted; then links, bold, italic, bare URLs.
  const pattern = /(`[^`\n]+`)|(\[[^\]\n]+\]\([^)\s]+\))|(\*\*[^*\n]+\*\*|(?<!\w)__[^_\n]+__(?!\w))|(\*[^*\s][^*\n]*\*|(?<!\w)_[^_\s][^_\n]*_(?!\w))|(https?:\/\/[^\s<>)\]]+)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${index++}`;
    const [token] = match;
    if (match[1]) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (match[2]) {
      const parts = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      const label = parts?.[1] ?? token;
      const href = parts?.[2] ?? '';
      nodes.push(SAFE_LINK.test(href)
        ? <a key={key} href={href} target="_blank" rel="noopener noreferrer">{inline(label, key)}</a>
        : <React.Fragment key={key}>{label}</React.Fragment>);
    } else if (match[3]) {
      nodes.push(<strong key={key}>{inline(token.slice(2, -2), key)}</strong>);
    } else if (match[4]) {
      nodes.push(<em key={key}>{inline(token.slice(1, -1), key)}</em>);
    } else if (match[5]) {
      const url = token.replace(/[.,;:!?]+$/, '');
      nodes.push(<a key={key} href={url} target="_blank" rel="noopener noreferrer">{url}</a>);
      last = match.index + url.length;
      pattern.lastIndex = last;
      continue;
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
};

const withBreaks = (lines: string[], keyPrefix: string): React.ReactNode[] => {
  const out: React.ReactNode[] = [];
  lines.forEach((line, i) => {
    if (i > 0) out.push(<br key={`${keyPrefix}-br${i}`} />);
    out.push(...inline(line, `${keyPrefix}-${i}`));
  });
  return out;
};

const LIST_ITEM = /^(\s*)([-*•+]|\d+[.)])\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const cells = (row: string) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim());

interface ListNode { ordered: boolean; items: { text: string; children: ListNode | null }[] }

const buildList = (entries: { depth: number; ordered: boolean; text: string }[]): ListNode => {
  const root: ListNode = { ordered: entries[0]?.ordered ?? false, items: [] };
  const stack: { depth: number; list: ListNode }[] = [{ depth: entries[0]?.depth ?? 0, list: root }];
  for (const entry of entries) {
    while (stack.length > 1 && entry.depth < stack[stack.length - 1]!.depth) stack.pop();
    let top = stack[stack.length - 1]!;
    if (entry.depth > top.depth) {
      const parent = top.list.items[top.list.items.length - 1];
      if (parent) {
        const child: ListNode = { ordered: entry.ordered, items: [] };
        parent.children = child;
        stack.push({ depth: entry.depth, list: child });
        top = stack[stack.length - 1]!;
      }
    }
    top.list.items.push({ text: entry.text, children: null });
  }
  return root;
};

const renderList = (node: ListNode, keyPrefix: string): React.ReactNode => {
  const Tag = node.ordered ? 'ol' : 'ul';
  return (
    <Tag key={keyPrefix}>
      {node.items.map((item, i) => (
        <li key={`${keyPrefix}-${i}`}>
          {inline(item.text, `${keyPrefix}-${i}`)}
          {item.children ? renderList(item.children, `${keyPrefix}-${i}c`) : null}
        </li>
      ))}
    </Tag>
  );
};

export const RichText: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;
  const nextKey = () => `b${key++}`;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (!line.trim()) { i += 1; continue; }

    const fence = /^\s*```/.exec(line);
    if (fence) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```/.test(lines[i] ?? '')) { code.push(lines[i] ?? ''); i += 1; }
      i += 1;
      blocks.push(<pre key={nextKey()}><code>{code.join('\n')}</code></pre>);
      continue;
    }

    const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (heading) {
      const level = Math.min(Math.max((heading[1] ?? '#').length, 1), 3);
      const Tag = (`h${level + 3}` as 'h4' | 'h5' | 'h6');
      const k = nextKey();
      blocks.push(<Tag key={k} className="gtg-rich__heading">{inline(heading[2] ?? '', k)}</Tag>);
      i += 1;
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { blocks.push(<hr key={nextKey()} />); i += 1; continue; }

    if (TABLE_ROW.test(line) && TABLE_SEPARATOR.test(lines[i + 1] ?? '')) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i] ?? '')) { rows.push(cells(lines[i] ?? '')); i += 1; }
      const k = nextKey();
      blocks.push(
        <div key={k} className="gtg-rich__table" role="region" tabIndex={0}>
          <table>
            <thead><tr>{head.map((cell, c) => <th key={c}>{inline(cell, `${k}h${c}`)}</th>)}</tr></thead>
            <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}>{inline(cell, `${k}r${r}c${c}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i] ?? '')) { quote.push((lines[i] ?? '').replace(/^\s*>\s?/, '')); i += 1; }
      const k = nextKey();
      blocks.push(<blockquote key={k}>{withBreaks(quote, k)}</blockquote>);
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const entries: { depth: number; ordered: boolean; text: string }[] = [];
      while (i < lines.length) {
        const current = lines[i] ?? '';
        const item = LIST_ITEM.exec(current);
        if (item) {
          entries.push({ depth: Math.floor((item[1] ?? '').replace(/\t/g, '  ').length / 2), ordered: /\d/.test(item[2] ?? ''), text: item[3] ?? '' });
          i += 1;
        } else if (current.trim() && /^\s{2,}\S/.test(current) && entries.length) {
          // Continuation line of the previous item.
          entries[entries.length - 1]!.text += ` ${current.trim()}`;
          i += 1;
        } else break;
      }
      blocks.push(renderList(buildList(entries), nextKey()));
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length) {
      const current = lines[i] ?? '';
      if (!current.trim() || /^\s*```/.test(current) || /^(#{1,6})\s+/.test(current) || LIST_ITEM.test(current) || /^\s*>/.test(current)
        || (TABLE_ROW.test(current) && TABLE_SEPARATOR.test(lines[i + 1] ?? ''))) break;
      paragraph.push(current);
      i += 1;
    }
    const k = nextKey();
    blocks.push(<p key={k}>{withBreaks(paragraph, k)}</p>);
  }

  return <div className="gtg-rich">{blocks}</div>;
};
