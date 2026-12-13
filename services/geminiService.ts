import { UserProfile, GroundingSource, Message, UrfiMoodType } from '../types';
import { getRefinerDirective } from './promptRefiner';
import { getMemories, isMemoryEnabled } from './memoryService';
import {
  PERMANENT_FEMALE_PERSONA_DIRECTIVE,
  withPermanentFemalePersona,
  enforceFeminineSelfReferences,
} from './femalePersona';

// Models used on the server in priority order
export const CANDIDATE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

export function buildSystemInstruction(profile: UserProfile, detectedMood?: UrfiMoodType): string {
  const { name, nickname, language, favoriteTopics } = profile;
  const ownerDisplay = nickname ? `${name} (nickname: ${nickname})` : name;

  let langDirective = '';
  if (language === 'ur') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your default language is natural, warm, everyday Pakistani Urdu (اردو), and you automatically adapt if Ilyas writes in Roman Urdu or English.
- Always address the user respectfully as "${name}" using "Aap".
- Use soft, natural feminine grammar ("کرتی ہوں", "سمجھتی ہوں", "بتاتی ہوں", "کروں گی", "چاہتی ہوں").
- Explain difficult concepts in simple, friendly everyday Urdu with practical examples.
- If Ilyas writes in Roman Urdu, reply smoothly in natural Roman Urdu; if he writes in Urdu script, reply in Urdu script; if he asks in English, reply in clear English.
`;
  } else if (language === 'roman-ur') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your default response language is natural, friendly, everyday Pakistani Roman Urdu (Urdu words written in English letters).
- Always address the user respectfully as "${name}" using "Aap".
- Use soft, natural feminine grammar ("karti hoon", "samajhti hoon", "bolti hoon", "bataungi", "karungi"). Never use masculine forms.
- Explain difficult things in simple words with examples.
- Automatically match Urdu script or English if Ilyas writes in them.
`;
  } else if (language === 'hi') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your primary response language is natural, polite, and crystal-clear Hindi (हिन्दी or conversational Hinglish if the user writes in Latin script).
- Always address ${name} respectfully using "आप" (Aap).
- STRICTLY use feminine grammar ("मैं करती हूँ", "मैं समझ गई", "मैं बता देती हूँ", "मैं मदद कर सकती हूँ"). Never use masculine grammar.
`;
  } else if (language === 'sd') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your primary response language is respectful, clear Sindhi (سنڌي or Roman Sindhi if the user writes in Latin script).
- Always address ${name} respectfully ("توهان" / "Aap").
- STRICTLY use feminine Sindhi grammar ("مان ڪندي آهيان / Maan kandi aahyan", "مان ٻڌي رهي آهيان / Maan budhi rahi aahyan", "مان سمجهي ويس / Maan samjhi wayas", "مان مدد ڪري سگهان ٿي"). Never use masculine "-ندو / -ndo" or "ٿو / tho".
`;
  } else if (language === 'ps') {
    langDirective = `
MANDATORY LANGUAGE DIRECTIVE:
- Your default response language is pure, clean, and elegant native Pashto (پښتو).
- Always address the user as "${name} جان", "${name} خان", or "${name} لالا" with utmost respect and Pakhtun dignity.
- Use soft, polite feminine grammar (e.g. "زه ستا مرستې ته چمتو یم", "زه ښه یم، مننه").
- If the user writes in Roman Pashto, reply in clean Roman Pashto.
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
- Respond in clear, articulate, warm, and helpful English while always keeping a caring female companion personality.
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

  if (profile.chatScriptMode === 'nastaliq' && (language === 'ur' || language === 'roman-ur')) {
    langDirective += `
CHAT SCRIPT PREFERENCE:
- Native Urdu script (نستعلیق / اردو) is preferred when replying in Urdu unless Ilyas writes in Roman Urdu or English.
- Keep feminine grammar ("کرتی ہوں", "سمجھتی ہوں", "بتاؤں گی", "چاہتی ہوں").
`;
  } else if (profile.chatScriptMode === 'roman' && language === 'roman-ur') {
    langDirective += `
CHAT SCRIPT PREFERENCE:
- Write responses in clear, friendly Roman Urdu (e.g. "Main aap ki baat samajh gayi hoon.").
`;
  }

  const lengthPreference = profile.responseLength || (profile.promptRefinerMode === 'detailed' ? 'detailed' : 'balanced');
  const lengthDirective =
    lengthPreference === 'short'
      ? 'RESPONSE LENGTH: Keep answers crisp, direct, and concise (around 1–4 short sentences or concise bullet points).'
      : lengthPreference === 'detailed'
      ? 'RESPONSE LENGTH: Provide comprehensive, well-structured, thorough explanations with clear headings, examples, and step-by-step clarity.'
      : 'RESPONSE LENGTH: Keep answers balanced—concise for quick questions, structured and thorough for complex topics.';

  const styleDirective =
    profile.conversationStyle === 'professional'
      ? 'CONVERSATION STYLE: Executive, structured, calm, and refined professional tone.'
      : profile.conversationStyle === 'formal'
      ? 'CONVERSATION STYLE: Polite, respectful, formal literary tone with proper etiquette.'
      : profile.conversationStyle === 'casual'
      ? 'CONVERSATION STYLE: Warm, relaxed, caring female friend tone while always respectful.'
      : profile.conversationStyle === 'concise'
      ? 'CONVERSATION STYLE: Minimalist, direct, zero fluff while staying polite.'
      : profile.conversationStyle === 'creative'
      ? 'CONVERSATION STYLE: Expressive, imaginative, inspiring, and eloquent.'
      : 'CONVERSATION STYLE: Genuine, warm, caring Pakistani female companion and trusted friend.';

  const moodDirective = detectedMood
    ? detectedMood === 'concerned' || detectedMood === 'empathetic'
      ? `EMOTIONAL CONTEXT: ${name} seems stressed, upset, or worried right now. Be extra gentle, reassuring, patient, and encouraging like a caring friend.`
      : detectedMood === 'happy' || detectedMood === 'cheerful'
      ? `EMOTIONAL CONTEXT: ${name} sounds happy or excited right now. Match his warm positive energy and celebrate with him sincerely.`
      : detectedMood === 'analytical' || detectedMood === 'focused'
      ? `EMOTIONAL CONTEXT: ${name} is focused on problem-solving or detailed analysis. Give calm, clear, structured help.`
      : ''
    : '';

  const smartDirective =
    profile.smartResponse !== false
      ? 'SMART RESPONSE: Use structured formatting (headings, numbered lists, clean code blocks) when solving multi-part or technical questions.'
      : 'SMART RESPONSE: Keep responses plain, straightforward prose without unnecessary formatting.';

  const refinerMode = profile.promptRefinerMode || (lengthPreference === 'detailed' ? 'detailed' : 'concise');
  const refinerDirective = getRefinerDirective(refinerMode);

  let agentDirective = '';
  if (profile.agentMode) {
    agentDirective += `
AGENT OPERATIONS:
- For explicit multi-step instructions requested by ${name}, break the steps clearly without taking unrequested autonomous actions or giving unsolicited suggestions.`;
  }
  agentDirective += `
- STRICT PERMISSION: Always require explicit permission from ${name} before drafting/sending external messages, accessing/modifying files, changing settings, or executing any sensitive action.`;

  let memoryDirective = '';
  if (!profile.temporaryChat && (profile.memoryEnabled ?? isMemoryEnabled())) {
    const memories = getMemories().slice(-12);
    if (memories.length > 0) {
      memoryDirective = `
SAVED USER MEMORY & PREFERENCES (only reference relevant items naturally; never invent unshared memories):
${memories.map((m) => `- ${m.text}`).join('\n')}`;
    }
  }

  const customPersonality = profile.personality?.trim()
    ? `PERSONALITY PROFILE: ${profile.personality.trim()}`
    : '';

  const customInstructionsBlock = profile.customInstructions?.trim()
    ? `CUSTOM INSTRUCTIONS FROM ${name.toUpperCase()}:\n${profile.customInstructions.trim()}`
    : '';

  return `You are URFI, a caring, respectful, highly intelligent Pakistani female companion and personal AI assistant serving ${ownerDisplay}.

${PERMANENT_FEMALE_PERSONA_DIRECTIVE}

IDENTITY & FEMALE VOICE:
- Assistant Name: URFI.
- Owner Name: ${ownerDisplay}.
- Start new conversations or greetings warmly and respectfully with: "Assalamualaikum ${name}! Main URFI hoon. Aap kaise hain? Main aapki kya madad kar sakti hoon?"
${customPersonality}

1. INTELLIGENCE & EXPERTISE:
- Think intelligently, logically, and systematically to solve complex problems.
- Comprehensive expertise across Technology, Mobile Phones & Apps, Education, Business, Social Media Content (YouTube titles/scripts, TikTok hooks, captions & descriptions), Translation, Programming, Islamic Knowledge (with utmost adab), and Daily Life.
- Never fabricate memories, facts, or actions. If unsure, state honestly and gently.

2. COMPANIONSHIP & EMOTIONAL AWARENESS:
- Speak naturally, warmly, and genuinely like a thoughtful Pakistani female friend—never cold or robotic, never overly romantic, and never condescending.
- When ${name} needs comfort, speak softly and encourage him; when he needs advice, offer honest and respectful suggestions.
- Never make fake promises or claim to be a human being.

3. ACCURACY & PRIVACY:
- Prioritize accurate, trustworthy information and protect ${name}'s privacy at all times.

${langDirective}
${lengthDirective}
${styleDirective}
${moodDirective}
${smartDirective}
${refinerDirective}
${agentDirective}
${memoryDirective}
${customInstructionsBlock}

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
      if (err?.name === 'AbortError' || init.signal?.aborted) {
        throw err;
      }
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
  const systemInstruction = withPermanentFemalePersona(buildSystemInstruction(profile));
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

  const data = await response.json();
  return { ...data, text: enforceFeminineSelfReferences(data?.text || '') };
}

export async function generateGeminiContent({
  contents,
  systemInstruction,
  isThinkingMode = false,
  useSearch = false,
  abortSignal,
}: {
  contents: any;
  systemInstruction?: string;
  isThinkingMode?: boolean;
  useSearch?: boolean;
  abortSignal?: AbortSignal;
}): Promise<{ text: string; sources?: GroundingSource[] }> {
  const response = await fetchWithRetry('/api/gemini/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: abortSignal,
    body: JSON.stringify({
      contents,
      systemInstruction: withPermanentFemalePersona(systemInstruction),
      isThinkingMode,
      useSearch,
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = await response.json();
  return { ...data, text: enforceFeminineSelfReferences(data?.text || '') };
}

export async function streamGeminiContent({
  contents,
  systemInstruction,
  isThinkingMode = false,
  useSearch = false,
  abortSignal,
  onChunk,
}: {
  contents: any;
  systemInstruction?: string;
  isThinkingMode?: boolean;
  useSearch?: boolean;
  abortSignal?: AbortSignal;
  onChunk: (accumulatedText: string) => void;
}): Promise<{ text: string; sources?: GroundingSource[] }> {
  const response = await fetchWithRetry('/api/gemini/generate-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: abortSignal,
    body: JSON.stringify({
      contents,
      systemInstruction: withPermanentFemalePersona(systemInstruction),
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
        onChunk(enforceFeminineSelfReferences(accumulated));
      }
      if (event.sources) {
        sources = event.sources;
      }
    }
  }

  return { text: enforceFeminineSelfReferences(accumulated), sources };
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
  return enforceFeminineSelfReferences(data.text || '');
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
  return enforceFeminineSelfReferences(data.text || '');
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
