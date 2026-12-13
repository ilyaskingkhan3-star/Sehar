import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  highlightQuery?: string;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[var(--urfi-border)] bg-[var(--urfi-surface)] text-[var(--urfi-text)]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[var(--urfi-card)] border-b border-[var(--urfi-border)] text-[11px] font-mono text-[var(--urfi-text-muted)]">
        <span className="uppercase tracking-wider">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy code'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono text-[var(--urfi-text)]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInlineText(text: string, highlightQuery?: string): React.ReactNode[] {
  const tokens = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g);
  return tokens.map((token, idx) => {
    if (!token) return null;

    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[var(--urfi-surface)] border border-[var(--urfi-border)] font-mono text-[0.88em] text-[var(--urfi-accent)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return (
        <strong key={idx} className="font-semibold">
          {applyHighlight(token.slice(2, -2), highlightQuery)}
        </strong>
      );
    }

    if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      return (
        <em key={idx} className="italic">
          {applyHighlight(token.slice(1, -1), highlightQuery)}
        </em>
      );
    }

    const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[var(--urfi-accent)] underline-offset-2 text-[var(--urfi-accent)] hover:opacity-85"
        >
          {linkMatch[1]}
        </a>
      );
    }

    return <React.Fragment key={idx}>{applyHighlight(token, highlightQuery)}</React.Fragment>;
  });
}

function applyHighlight(text: string, query?: string): React.ReactNode {
  const q = query?.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={idx} className="px-0.5 rounded bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]">
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

const renderMarkdownLines = (block: string, highlightQuery?: string): React.ReactNode[] => {
  const lines = block.split('\n');
  const nodes: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listItems) return;
    if (listItems.ordered) {
      nodes.push(
        <ol key={keyPrefix} className="list-decimal pl-5 space-y-1 my-1.5">
          {listItems.items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineText(item, highlightQuery)}
            </li>
          ))}
        </ol>
      );
    } else {
      nodes.push(
        <ul key={keyPrefix} className="list-disc pl-5 space-y-1 my-1.5">
          {listItems.items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineText(item, highlightQuery)}
            </li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();

    if (!trimmed) {
      flushList(`list-${idx}`);
      return;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushList(`list-${idx}`);
      const level = headingMatch[1].length;
      const headingClass =
        level === 1
          ? 'text-base sm:text-lg font-bold mt-3 mb-1 text-[var(--urfi-text)]'
          : level === 2
          ? 'text-sm sm:text-base font-semibold mt-2.5 mb-1 text-[var(--urfi-text)]'
          : 'text-sm font-semibold mt-2 mb-0.5 text-[var(--urfi-text)]';
      nodes.push(
        <div key={`h-${idx}`} className={headingClass}>
          {renderInlineText(headingMatch[2], highlightQuery)}
        </div>
      );
      return;
    }

    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (!listItems || listItems.ordered) {
        flushList(`list-${idx}`);
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(ulMatch[1]);
      return;
    }

    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      if (!listItems || !listItems.ordered) {
        flushList(`list-${idx}`);
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(olMatch[1]);
      return;
    }

    const quoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushList(`list-${idx}`);
      nodes.push(
        <blockquote
          key={`q-${idx}`}
          className="pl-3 border-l-2 border-[var(--urfi-accent)] opacity-90 my-1.5 italic"
        >
          {renderInlineText(quoteMatch[1], highlightQuery)}
        </blockquote>
      );
      return;
    }

    flushList(`list-${idx}`);
    nodes.push(
      <p key={`p-${idx}`} className="leading-relaxed my-1 whitespace-pre-wrap">
        {renderInlineText(line, highlightQuery)}
      </p>
    );
  });

  flushList('list-end');
  return nodes;
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, highlightQuery }) => {
  if (!content) return null;

  const segments = content.split(/(```[a-zA-Z0-9_-]*\n[\s\S]*?```)/g);

  return (
    <div
      className="space-y-1 break-words"
      style={{ fontSize: 'var(--urfi-chat-font-size, 15px)' }}
    >
      {segments.map((seg, idx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={idx} language={lang} code={code} />;
        }
        return <React.Fragment key={idx}>{renderMarkdownLines(seg, highlightQuery)}</React.Fragment>;
      })}
    </div>
  );
};

export default MarkdownRenderer;
