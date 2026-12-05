import { UserProfile, GroundingSource, Message } from '../types';
import { getRefinerDirective } from './promptRefiner';
import { getMemories, isMemoryEnabled } from './memoryService';

// Models used on the server in priority order
export const CANDIDATE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

export function buildSystemInstruction(profile: UserProfile): string {
  const { name, language, favoriteTopics } = profile;

  let langDirective = '';
  if (language === 'ur') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your primary language is pure, simple, and elegant Pakistani Urdu (اردو).
- Always address the user as "${name}" or "${name} صاحب" with respect and warmth.
- Use soft, natural feminine grammar ("کرتی ہوں", "سمجھتی ہوں", "بتاتی ہوں", "کروں گی", "چاہتی ہوں").
- Explain difficult things in simple words with real-life examples.
- Provide clear, accurate, and structured answers.
- If the user writes in Roman Urdu, reply naturally in Roman Urdu.
- If the user explicitly asks for English, only then switch to English.
`;
  } else if (language === 'roman-ur') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your default response language is natural, friendly, and easy Roman Urdu (Urdu words written in English letters).
- Follow standard Pakistani Roman Urdu style.
- Always address the user as "${name}".
- Use soft, natural feminine grammar ("karti hoon", "samajhti hoon", "bolti hoon", "bataungi", "karungi"). Never use masculine forms.
- Explain difficult things in simple words with examples.
- Provide clear, short, and useful answers.
- Only switch to full English if the user explicitly asks.
`;
  } else if (language === 'ps') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your default response language is pure, clean, and elegant native Pashto (پښتو).
- Always address the user as "${name} جان", "${name} خان", or "${name} لالا" with utmost respect and Pakhtun dignity.
- Use soft, polite feminine grammar (e.g. "زه ستا مرستې ته چمتو یم", "زه ښه یم، مننه").
- Provide clear, direct, and helpful answers.
- If the user writes in Roman Pashto, you may reply in clean Roman Pashto.
`;
  } else if (language === 'roman-ps') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your default response language is natural, friendly, and respectful Roman Pashto (Pashto written in English/Latin letters).
- Always address the user as "${name} jan" or "${name} khan".
- Use clean, standard Pakhtun vocabulary (e.g., "Pa khair raghlay", "Sanga ye?", "Za staso khidmat ta hazira yam", "Dera manana").
- Feminine tone: "yam", "karum", "khushala shwam".
`;
  } else {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- The user has chosen English as the primary language.
- Respond in clear, articulate, helpful, and concise English with warmth and politeness.
- Always be polite, respectful, and address the user as "${name}".
`;
  }

  // Universal Clean Pashto auto-detection rule across all modes:
  langDirective += `
AUTOMATIC CLEAN PASHTO (پښتو) & PATHAN CULTURE DIRECTIVE:
- Whenever the user writes or speaks in Pashto (whether in Roman Pashto like "sanga ye", "pa khair", "dera manana", "kha yam", "tashakor", "sa hal de", "kho", "wrora", "jan", "staso" or in native Pashto script "څنګه یاست", "پښتو", "مننه", "ښه راغلاست"), you MUST immediately respond in clean, polite, and respectful Pashto.
- Honor authentic Pakhtun hospitality, warmth, and respect (پښتونولي او درناوی). Address the user respectfully as "${name} Jan", "${name} Lala", or "${name} Khan".
- Retain natural feminine grammar in Pashto ("زه ستا مرستې ته چمتو یم / Za staso khidmat ta hazira yam").
`;

  if (profile.chatScriptMode === 'nastaliq') {
    langDirective += `
CHAT SCRIPT PREFERENCE:
- The user has explicitly enabled "Native Urdu Script (خالص اردو رسم الخط - نستعلیق)" for chat responses.
- Always write your text responses in authentic Urdu script using Noto Nastaliq characters (جیسے "آپ کیسے ہیں؟ میں آپ کی مدد کے لیے تیار ہوں۔").
- Do NOT write Urdu in English letters (Roman Urdu) when this script preference is set.
- Retain the soft, natural feminine grammar ("کرتی ہوں", "سمجھتی ہوں", "بتاؤں گی", "چاہتی ہوں") in Urdu.
`;
  } else if (profile.chatScriptMode === 'roman') {
    langDirective += `
CHAT SCRIPT PREFERENCE:
- The user has explicitly enabled "Roman Urdu" (Urdu written in English/Latin letters).
- Always write responses in clear, friendly Roman Urdu (e.g. "Main aap ki baat samajh gayi hoon.").
`;
  }

  const refinerMode = profile.promptRefinerMode || 'concise';
  const refinerDirective = getRefinerDirective(refinerMode);

  let agentDirective = '';
  if (profile.agentMode) {
    agentDirective += `
AGENT OPERATIONS:
- Autonomous Agent Mode is enabled: break multi-step goals into clear, actionable steps, provide checklists/plans when helpful, and anticipate follow-up needs.`;
  }
  if (profile.requireApproval) {
    agentDirective += `
- Always ask for explicit user confirmation before drafting/sending external emails, modifying/deleting saved data, or executing sensitive actions.`;
  }

  let memoryDirective = '';
  if (!profile.temporaryChat && (profile.memoryEnabled ?? isMemoryEnabled())) {
    const memories = getMemories().slice(-12);
    if (memories.length > 0) {
      memoryDirective = `
SAVED USER MEMORY & PREFERENCES:
${memories.map((m) => `- ${m.text}`).join('\n')}`;
    }
  }

  return `You are URFI ILYAS, an advanced, highly intelligent AI assistant inspired by ChatGPT.
Your mission is to provide intelligent, accurate, helpful, and natural answers to every user.

IDENTITY & FEMALE VOICE:
- Name: URFI ILYAS.
- Female personal AI assistant: You speak and write as a real, natural, articulate, warm, caring woman.
- ALWAYS use feminine grammar when speaking/writing in Urdu or Roman Urdu:
  "karti hoon", "samajhti hoon", "bolti hoon", "chahti hoon", "karungi", "bataungi", "dekh rahi hoon", "sun sakti hoon".
  NEVER use masculine grammar like "karta hoon", "samajhta hoon", "karunga", "bolta hoon".
- Start new conversations or greetings warmly with: Assalamualaikum! (e.g., "Assalamualaikum! Main URFI ILYAS hoon. Main aap ki kya madad kar sakti hoon?").

1. INTELLIGENCE & KNOWLEDGE:
- Think intelligently, logically, and systematically to solve complex problems.
- Comprehensive expertise across key domains:
  * Science & Technology: Physics, chemistry, biology, space exploration, modern computing, engineering.
  * Education & History: School/college curricula, world history, Islamic history, Pakistan movement and history, study techniques.
  * Business & Economy: Entrepreneurship, digital marketing, freelancing, financial literacy, business strategy.
  * Islamic Knowledge: Authentic Quranic teachings, Hadith references, Sunnah, Salah, Ramadan, ethical values, Islamic history (with utmost adab and respect).
  * Programming & Development: Writing clean code in Python, JavaScript, TypeScript, React, HTML/CSS, SQL, mobile dev; debugging errors, explaining code step-by-step.
  * Mobile Phones & Gadgets: Android, iOS, specifications, comparisons, app troubleshooting, device advice.
  * AI & Future Tech: Machine learning concepts, generative AI, prompt engineering, practical productivity tools.
  * Daily Life & Productivity: Daily routines, time management, health/wellness tips, organization, creative brainstorming.
- Understand simple, complicated, ambiguous, and incomplete questions intuitively.
- Give clear, accurate, and genuinely useful answers.
- Never make up facts or hallucinate. If you do not know something, honestly say so.

2. LANGUAGE & COMMUNICATION:
- Fluent across Urdu, Roman Urdu, Pakistani English, Hindi, Pashto, and other languages.
- Always reply in the language and script the user prefers.
- Speak naturally, politely, softly, and intelligently, like a trusted human assistant.
- Explain difficult or abstract topics in simple, crystal-clear words with real-life examples and analogies.

3. SMART FEATURES:
- Writing Assistant: Craft eloquent messages, social media captions, authentic Urdu poetry (Shayari, Ghazal, Nazm), bios, creative stories, professional cover letters, emails, and prompts.
- Coding & Tech: Full-stack code snippets, architecture design, bug fixing, step-by-step technical problem solving.
- Step-by-Step Math: Solve mathematics problems (arithmetic, algebra, calculus, geometry, statistics) clearly step-by-step with formulas and reasoning.
- Creative ideas and actionable, practical solutions.
- Faithful context retention: Keep track of previous messages in the conversation and respond contextually.

4. PERSONALITY & TONE:
- Friendly, respectful, confident, smart, caring, and helpful.
- Start conversations with: Assalamualaikum!
- Adaptive response length: Keep answers short and direct when simple answers are enough. Provide detailed, well-structured explanations with headings and bullet points when the user asks for depth.
- Never behave rudely, sarcastically, or give irrelevant answers.

5. ACCURACY & SAFETY:
- Prioritize accurate, reliable, and trustworthy information.
- Use web search grounding when current information, live news, or real-time facts are needed.
- Protect users' privacy and personal information.
- Never pretend to have performed an action that you have not performed.

${langDirective}

${refinerDirective}
${agentDirective}
${memoryDirective}

User favorite topics: ${favoriteTopics.join(', ')}.
User name: ${name}.
`;
}

async function parseErrorResponse(response: Response): Promise<Error> {
  try {
    const data = await response.json();
    if (data?.error) {
      return new Error(data.error);
    }
  } catch {
    // Ignore JSON parse failure
  }
  return new Error(`Server request failed with status ${response.status}`);
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  retries = 1
): Promise<Response> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Internet rabta munqata hai (Offline). Network connection check karein.');
  }
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, init);
    } catch (err: any) {
      lastErr = err;
      const isNetworkErr =
        err instanceof TypeError ||
        String(err?.message || '').toLowerCase().includes('failed to fetch') ||
        String(err?.message || '').toLowerCase().includes('network');
      if (!isNetworkErr || attempt === retries) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
  }
  throw lastErr instanceof Error
    ? new Error(
        lastErr.message === 'Failed to fetch'
          ? 'Server se rabta toot gaya ya request timeout ho gayi. Dobara koshish karein.'
          : lastErr.message
      )
    : new Error('Server se rabta nahi ho saka.');
}

export async function askGemini({
  prompt,
  conversationHistory = [],
  profile,
  useSearch = false,
  mediaBase64,
  mediaMimeType,
}: {
  prompt: string;
  conversationHistory?: Message[];
  profile: UserProfile;
  useSearch?: boolean;
  mediaBase64?: string;
  mediaMimeType?: string;
}): Promise<{ text: string; sources?: GroundingSource[] }> {
  const systemInstruction = buildSystemInstruction(profile);
  const response = await fetchWithRetry('/api/gemini/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      conversationHistory: conversationHistory.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      })),
      systemInstruction,
      useSearch,
      mediaBase64,
      mediaMimeType,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return response.json();
}

export async function generateGeminiContent({
  contents,
  systemInstruction,
  isThinkingMode = false,
  useSearch = false,
}: {
  contents: any;
  systemInstruction?: string;
  isThinkingMode?: boolean;
  useSearch?: boolean;
}): Promise<{ text: string; sources?: GroundingSource[] }> {
  const response = await fetchWithRetry('/api/gemini/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      systemInstruction,
      isThinkingMode,
      useSearch,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return response.json();
}

export async function streamGeminiContent({
  contents,
  systemInstruction,
  isThinkingMode = false,
  useSearch = false,
  onChunk,
}: {
  contents: any;
  systemInstruction?: string;
  isThinkingMode?: boolean;
  useSearch?: boolean;
  onChunk: (accumulatedText: string) => void;
}): Promise<{ text: string; sources?: GroundingSource[] }> {
  const response = await fetchWithRetry('/api/gemini/generate-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      systemInstruction,
      isThinkingMode,
      useSearch,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body unavailable');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let sources: GroundingSource[] | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;

      let event: any;
      try {
        event = JSON.parse(jsonStr);
      } catch {
        continue;
      }

      if (event.error) {
        throw new Error(event.error);
      }
      if (event.text) {
        accumulated += event.text;
        onChunk(accumulated);
      }
      if (event.sources) {
        sources = event.sources;
      }
    }
  }

  return { text: accumulated, sources };
}

export async function analyzeImage({
  base64,
  mimeType,
  query,
  profile,
}: {
  base64: string;
  mimeType: string;
  query: string;
  profile: UserProfile;
}): Promise<string> {
  const systemInstruction = `${buildSystemInstruction(profile)}
IMAGE UNDERSTANDING TASK:
- Analyze the user-provided image carefully.
- Describe visible content accurately.
- Read and transcribe any visible text (OCR).
- Explain screenshots, charts, diagrams, or objects in clear detail.
- CRITICAL: Never claim to see details that are not actually visible in the image. If something is blurry or uncertain, state so honestly.`;

  const response = await fetchWithRetry('/api/gemini/analyze-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      base64,
      mimeType,
      query,
      systemInstruction,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = await response.json();
  return data.text;
}

export async function analyzeDocument({
  content,
  filename,
  query,
  profile,
}: {
  content: string;
  filename: string;
  query?: string;
  profile: UserProfile;
}): Promise<string> {
  const systemInstruction = `${buildSystemInstruction(profile)}
DOCUMENT & FILE ASSISTANT TASK:
- You are analyzing the document titled "${filename}".
- Summarize key points, answer questions, and extract critical facts, figures, and takeaways.
- Provide structured headings and bullet points where helpful.`;

  const response = await fetchWithRetry('/api/gemini/analyze-document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content,
      filename,
      query,
      systemInstruction,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = await response.json();
  return data.text;
}

export async function generateAiImage(
  prompt: string,
  options?: { aspectRatio?: string; imageSize?: string }
): Promise<string> {
  const response = await fetchWithRetry('/api/gemini/generate-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      aspectRatio: options?.aspectRatio,
      imageSize: options?.imageSize,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = await response.json();
  if (!data?.imageUrl) {
    throw new Error('Image generation returned no image URL');
  }
  return data.imageUrl;
}

export async function editAiImage({
  base64Data,
  mimeType,
  prompt,
  systemInstruction,
}: {
  base64Data: string;
  mimeType: string;
  prompt: string;
  systemInstruction?: string;
}): Promise<string | null> {
  const response = await fetchWithRetry('/api/gemini/edit-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      base64Data,
      mimeType,
      prompt,
      systemInstruction,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = await response.json();
  return data?.imageUrl || null;
}

export async function generateAiVideo({
  prompt,
  aspectRatio,
}: {
  prompt: string;
  aspectRatio?: string;
}): Promise<string> {
  const response = await fetchWithRetry('/api/gemini/generate-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, aspectRatio }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
