import React, { useState } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

/**
 * Basic syntax highlighting for code blocks without heavy external dependencies.
 */
function highlightCode(code: string, language: string): React.ReactNode[] {
  const lines = code.split('\n');

  return lines.map((line, lineIdx) => {
    // Highlight tokens: strings, comments, keywords, numbers
    const tokens: React.ReactNode[] = [];
    let currentIdx = 0;

    // Line comment check
    if (line.trim().startsWith('//') || line.trim().startsWith('#')) {
      return (
        <div key={lineIdx} className="leading-5">
          <span className="text-slate-500 italic select-text">{line || ' '}</span>
        </div>
      );
    }

    // Keyword & string scanner regex
    const regex = /(\b(?:import|export|from|as|default|const|let|var|function|return|if|else|switch|case|break|for|while|do|try|catch|finally|throw|class|extends|new|this|super|async|await|typeof|instanceof|void|delete|true|false|null|undefined|def|self|lambda|elif|yield|with|int|float|str|bool|interface|type)\b)|(["'`])(?:(?=(\\?))\2.)*?\1|(\b\d+(?:\.\d+)?\b)|(\/\/[^\n]*|#[^\n]*)/g;

    let match: RegExpExecArray | null;
    let lastMatchEnd = 0;

    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastMatchEnd) {
        tokens.push(
          <span key={`plain-${lineIdx}-${lastMatchEnd}`} className="text-slate-200">
            {line.substring(lastMatchEnd, match.index)}
          </span>
        );
      }

      const matchText = match[0];
      if (match[1]) {
        // Keyword
        tokens.push(
          <span key={`kw-${lineIdx}-${match.index}`} className="text-[#00E5FF] font-semibold">
            {matchText}
          </span>
        );
      } else if (match[2]) {
        // String
        tokens.push(
          <span key={`str-${lineIdx}-${match.index}`} className="text-emerald-300">
            {matchText}
          </span>
        );
      } else if (match[3]) {
        // Number
        tokens.push(
          <span key={`num-${lineIdx}-${match.index}`} className="text-amber-300">
            {matchText}
          </span>
        );
      } else if (match[4]) {
        // Comment
        tokens.push(
          <span key={`comm-${lineIdx}-${match.index}`} className="text-slate-500 italic">
            {matchText}
          </span>
        );
      }

      lastMatchEnd = regex.lastIndex;
    }

    if (lastMatchEnd < line.length) {
      tokens.push(
        <span key={`plain-end-${lineIdx}`} className="text-slate-200">
          {line.substring(lastMatchEnd)}
        </span>
      );
    }

    return (
      <div key={lineIdx} className="leading-5 font-mono">
        {tokens.length > 0 ? tokens : <span>&nbsp;</span>}
      </div>
    );
  });
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const displayLang = language ? language.toLowerCase() : 'code';

  return (
    <div className="my-3 rounded-xl border border-white/10 bg-[#050816] overflow-hidden shadow-xl text-left select-text">
      {/* Code Header Bar */}
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#0B1020]/90 border-b border-white/10 select-none">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-[#00E5FF]" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#9AA4B2] font-bold">
            {displayLang}
          </span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors cursor-pointer"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>

      {/* Code Body */}
      <div className="p-3.5 overflow-x-auto text-xs font-mono scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
        {highlightCode(code, displayLang)}
      </div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, isStreaming = false }) => {
  // Parse blocks: code blocks ``` ... ``` vs text paragraphs
  const blocks: React.ReactNode[] = [];
  const lines = content.split('\n');

  let inCodeBlock = false;
  let codeLang = '';
  let codeBuffer: string[] = [];
  let textBuffer: string[] = [];

  const flushTextBuffer = (key: string | number) => {
    if (textBuffer.length === 0) return;
    const textContent = textBuffer.join('\n');
    textBuffer = [];

    // Split text into lines for headers, lists, quotes, tables, and paragraphs
    const paragraphs = textContent.split(/\n\n+/);

    paragraphs.forEach((p, pIdx) => {
      const pTrimmed = p.trim();
      if (!pTrimmed) return;

      // Header 1 (# ...)
      if (pTrimmed.startsWith('# ')) {
        blocks.push(
          <h1 key={`h1-${key}-${pIdx}`} className="text-lg sm:text-xl font-bold text-white tracking-tight mt-4 mb-2">
            {renderInline(pTrimmed.replace(/^#\s+/, ''))}
          </h1>
        );
        return;
      }

      // Header 2 (## ...)
      if (pTrimmed.startsWith('## ')) {
        blocks.push(
          <h2 key={`h2-${key}-${pIdx}`} className="text-base sm:text-lg font-bold text-white tracking-tight mt-3 mb-1.5 flex items-center gap-2">
            <span className="w-1 h-3.5 rounded-full bg-[#00E5FF]" />
            {renderInline(pTrimmed.replace(/^##\s+/, ''))}
          </h2>
        );
        return;
      }

      // Header 3 (### ...)
      if (pTrimmed.startsWith('### ')) {
        blocks.push(
          <h3 key={`h3-${key}-${pIdx}`} className="text-sm sm:text-base font-semibold text-[#00E5FF] mt-2 mb-1">
            {renderInline(pTrimmed.replace(/^###\s+/, ''))}
          </h3>
        );
        return;
      }

      // Blockquote (> ...)
      if (pTrimmed.startsWith('> ')) {
        const quoteLines = p.split('\n').map(l => l.replace(/^>\s*/, '')).join('\n');
        blocks.push(
          <blockquote key={`quote-${key}-${pIdx}`} className="my-2 pl-3 border-l-2 border-[#00E5FF]/60 text-slate-300 italic text-xs sm:text-sm bg-white/[0.02] py-1 rounded-r-lg">
            {renderInline(quoteLines)}
          </blockquote>
        );
        return;
      }

      // Unordered List (- or *)
      if (p.split('\n').some(l => /^(\s*[-*]\s+)/.test(l))) {
        const listItems = p.split('\n').filter(l => l.trim().length > 0);
        blocks.push(
          <ul key={`ul-${key}-${pIdx}`} className="my-2 space-y-1 text-xs sm:text-sm text-slate-200 pl-4 list-disc marker:text-[#00E5FF]">
            {listItems.map((item, itemIdx) => (
              <li key={itemIdx}>
                {renderInline(item.replace(/^\s*[-*]\s+/, ''))}
              </li>
            ))}
          </ul>
        );
        return;
      }

      // Ordered List (1. 2.)
      if (p.split('\n').some(l => /^(\s*\d+\.\s+)/.test(l))) {
        const listItems = p.split('\n').filter(l => l.trim().length > 0);
        blocks.push(
          <ol key={`ol-${key}-${pIdx}`} className="my-2 space-y-1 text-xs sm:text-sm text-slate-200 pl-4 list-decimal marker:text-[#00E5FF] font-sans">
            {listItems.map((item, itemIdx) => (
              <li key={itemIdx}>
                {renderInline(item.replace(/^\s*\d+\.\s+/, ''))}
              </li>
            ))}
          </ol>
        );
        return;
      }

      // Standard Paragraph
      blocks.push(
        <p key={`p-${key}-${pIdx}`} className="text-xs sm:text-sm text-slate-200 leading-relaxed my-1.5 whitespace-pre-wrap select-text">
          {renderInline(p)}
        </p>
      );
    });
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    // Check code fence start/end ```
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        // Close code block
        blocks.push(
          <CodeBlock
            key={`code-${index}`}
            language={codeLang}
            code={codeBuffer.join('\n')}
          />
        );
        codeBuffer = [];
        inCodeBlock = false;
        codeLang = '';
      } else {
        // Open code block
        flushTextBuffer(index);
        inCodeBlock = true;
        codeLang = trimmed.replace(/^```/, '').trim();
      }
    } else if (inCodeBlock) {
      codeBuffer.push(line);
    } else {
      textBuffer.push(line);
    }
  });

  // Flush remaining buffers
  if (inCodeBlock && codeBuffer.length > 0) {
    blocks.push(
      <CodeBlock
        key="code-last"
        language={codeLang}
        code={codeBuffer.join('\n')}
      />
    );
  } else {
    flushTextBuffer('last');
  }

  return (
    <div className="space-y-1 text-left select-text">
      {blocks}
      {isStreaming && (
        <span className="inline-block w-1.5 h-4 ml-1 bg-[#00E5FF] animate-pulse align-middle rounded-sm" />
      )}
    </div>
  );
};

/**
 * Render inline formatting: **bold**, *italic*, `inline code`
 */
function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      // Bold
      parts.push(
        <strong key={`b-${match.index}`} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      // Italic
      parts.push(
        <em key={`i-${match.index}`} className="italic text-slate-300">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      // Inline code
      parts.push(
        <code
          key={`c-${match.index}`}
          className="px-1.5 py-0.5 rounded-md bg-[#050816] border border-white/10 text-[#00E5FF] text-[11px] font-mono select-text"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

export default MarkdownRenderer;
