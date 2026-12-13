import { Message, UserProfile } from '../types';
import { buildSystemInstruction, generateGeminiContent } from './geminiService';

export interface ExportOptions {
  title: string;
  messages: Message[];
  ownerName: string;
  summaryText?: string;
  includeTranscript?: boolean;
  extension?: 'txt' | 'md';
}

function sanitizeFilename(raw: string): string {
  const cleaned = (raw || 'urfi-chat')
    .toLowerCase()
    .replace(/[^a-z0-9\s-_]/gi, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return cleaned || 'urfi-chat';
}

function formatMessageTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function buildLocalSummaryFallback(
  messages: Message[],
  title: string,
  ownerName = 'Ilyas'
): string {
  if (!messages || messages.length === 0) {
    return `Summary (${title || 'Conversation'}): Is guftugu mein abhi koi messages maujood nahi hain.`;
  }
  const userMsgs = messages.filter((m) => m.role === 'user');
  const aiMsgs = messages.filter((m) => m.role !== 'user');
  const firstTopic = userMsgs[0]?.text?.replace(/\s+/g, ' ').trim().slice(0, 140) || 'General conversation';
  const lastReply = aiMsgs[aiMsgs.length - 1]?.text?.replace(/\s+/g, ' ').trim().slice(0, 180) || '';

  return [
    `Title: ${title || 'URFI AI Chat'}`,
    `Owner: ${ownerName}`,
    `Total Messages: ${messages.length} (${userMsgs.length} from ${ownerName}, ${aiMsgs.length} from URFI)`,
    `Main Topic: ${firstTopic}${userMsgs[0]?.text?.length > 140 ? '...' : ''}`,
    lastReply ? `Latest Outcome: ${lastReply}${aiMsgs[aiMsgs.length - 1]?.text?.length > 180 ? '...' : ''}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function generateChatSummary(
  messages: Message[],
  profile: UserProfile,
  title: string
): Promise<string> {
  if (!messages || messages.length === 0) {
    return buildLocalSummaryFallback(messages, title, profile.name || 'Ilyas');
  }

  const transcript = messages
    .slice(-40)
    .map((m) => `${m.role === 'user' ? profile.name || 'User' : 'URFI'}: ${m.text}`)
    .join('\n\n');

  try {
    const { text } = await generateGeminiContent({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Summarize this conversation cleanly in 4-6 concise bullet points (including key questions, decisions, and answers). Title: "${title}".\n\nConversation:\n${transcript}`,
            },
          ],
        },
      ],
      systemInstruction: buildSystemInstruction(profile),
    });
    return text?.trim() || buildLocalSummaryFallback(messages, title, profile.name || 'Ilyas');
  } catch {
    return buildLocalSummaryFallback(messages, title, profile.name || 'Ilyas');
  }
}

export function exportChatAsTextFile(opts: ExportOptions): string {
  const {
    title,
    messages,
    ownerName,
    summaryText,
    includeTranscript = true,
    extension = 'txt',
  } = opts;
  const dateStr = new Date().toLocaleString();
  const lines: string[] = [];

  if (extension === 'md') {
    lines.push(`# URFI AI — ${title || 'Conversation Export'}`);
    lines.push(`**Owner:** ${ownerName}  `);
    lines.push(`**Exported:** ${dateStr}`);
    lines.push('');
    if (summaryText) {
      lines.push('## Summary');
      lines.push(summaryText);
      lines.push('');
    }
    if (includeTranscript) {
      lines.push('## Transcript');
      lines.push('');
      for (const msg of messages) {
        const speaker = msg.role === 'user' ? ownerName || 'You' : 'URFI AI';
        lines.push(`### ${speaker} (${formatMessageTime(msg.timestamp)})`);
        lines.push(msg.text || '');
        lines.push('');
      }
    }
  } else {
    lines.push('============================================================');
    lines.push(`URFI AI — ${(title || 'Conversation Export').toUpperCase()}`);
    lines.push(`Owner: ${ownerName} | Exported: ${dateStr}`);
    lines.push('============================================================');
    lines.push('');
    if (summaryText) {
      lines.push('SUMMARY:');
      lines.push(summaryText);
      lines.push('');
      lines.push('------------------------------------------------------------');
      lines.push('');
    }
    if (includeTranscript) {
      for (const msg of messages) {
        const speaker = msg.role === 'user' ? ownerName || 'You' : 'URFI AI';
        lines.push(`[${formatMessageTime(msg.timestamp)}] ${speaker}:`);
        lines.push(msg.text || '');
        lines.push('');
      }
    }
  }

  const content = lines.join('\n');
  const filename = `${sanitizeFilename(title)}.${extension}`;
  const blob = new Blob([content], {
    type: extension === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
  });
  triggerBlobDownload(blob, filename);
  return filename;
}

function escapePdfText(input: string): string {
  const ascii = input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapTextLines(text: string, maxChars = 84): string[] {
  const result: string[] = [];
  const paragraphs = text.split(/\r?\n/);
  for (const para of paragraphs) {
    const trimmed = para.trimEnd();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ' ' + word;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

export function exportChatAsPdf(opts: ExportOptions): string {
  const { title, messages, ownerName, summaryText, includeTranscript = true } = opts;
  const dateStr = new Date().toLocaleString();
  const pdfLines: Array<{ text: string; bold?: boolean }> = [];

  pdfLines.push({ text: `URFI AI - ${title || 'Conversation Export'}`, bold: true });
  pdfLines.push({ text: `Owner: ${ownerName} | Exported: ${dateStr}` });
  pdfLines.push({ text: '------------------------------------------------------------------------------------' });
  pdfLines.push({ text: '' });

  if (summaryText) {
    pdfLines.push({ text: 'SUMMARY', bold: true });
    for (const l of wrapTextLines(summaryText, 84)) {
      pdfLines.push({ text: l });
    }
    pdfLines.push({ text: '' });
    pdfLines.push({ text: '------------------------------------------------------------------------------------' });
    pdfLines.push({ text: '' });
  }

  if (includeTranscript) {
    pdfLines.push({ text: 'CONVERSATION', bold: true });
    pdfLines.push({ text: '' });

    for (const msg of messages) {
      const speaker = msg.role === 'user' ? ownerName || 'You' : 'URFI AI';
      pdfLines.push({
        text: `${speaker} [${formatMessageTime(msg.timestamp)}]`,
        bold: true,
      });
      for (const l of wrapTextLines(msg.text || '', 84)) {
        pdfLines.push({ text: l });
      }
      pdfLines.push({ text: '' });
    }
  }

  const linesPerPage = 48;
  const pages: Array<Array<{ text: string; bold?: boolean }>> = [];
  for (let i = 0; i < pdfLines.length; i += linesPerPage) {
    pages.push(pdfLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) {
    pages.push([{ text: 'URFI AI - Empty Conversation', bold: true }]);
  }

  const objects: string[] = [];
  const pageObjStart = 5;
  const pageIds: number[] = [];
  const contentStreams: string[] = [];

  pages.forEach((pageLines, idx) => {
    const pageObjId = pageObjStart + idx * 2;
    pageIds.push(pageObjId);

    const streamOps: string[] = ['BT', '48 752 Td', '14 TL'];
    for (const line of pageLines) {
      const fontRef = line.bold ? '/F2 10.5 Tf' : '/F1 10 Tf';
      streamOps.push(fontRef);
      streamOps.push(`(${escapePdfText(line.text)}) Tj T*`);
    }
    streamOps.push('ET');
    contentStreams.push(streamOps.join('\n'));
  });

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj\n`;
  objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';
  objects[4] = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n';

  pages.forEach((_, idx) => {
    const pageObjId = pageObjStart + idx * 2;
    const contentObjId = pageObjId + 1;
    const stream = contentStreams[idx];
    objects[pageObjId] =
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`;
    objects[contentObjId] =
      `${contentObjId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += objects[id];
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const filename = `${sanitizeFilename(title)}.pdf`;
  const blob = new Blob([pdf], { type: 'application/pdf' });
  triggerBlobDownload(blob, filename);
  return filename;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, 500);
}
