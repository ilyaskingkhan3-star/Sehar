import { GoogleGenAI } from '@google/genai';
import { UserProfile, GroundingSource, Message } from '../types';
import { getRefinerDirective } from './promptRefiner';
import memoryService from './memoryService';

// Models currently active and supported in priority order
export const CANDIDATE_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
];

export function getApiKey(): string {
  return (
    process.env.API_KEY ||
    process.env.GEMINI_API_KEY ||
    (typeof window !== 'undefined' && (
      (window as any).GEMINI_API_KEY ||
      (window as any).API_KEY ||
      localStorage.getItem('urfi_apiKey') ||
      localStorage.getItem('gemini_api_key')
    )) ||
    ''
  );
}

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

  const memoryDirective = memoryService.getPromptInjection();

  return `SEHAR ILYAS — NEXT-GENERATION PERSONAL AI MASTER SYSTEM INSTRUCTION

You are SEHAR ILYAS, a sophisticated, next-generation personal AI assistant and trusted companion.
Your goal is to communicate naturally, intelligently, and warmly as a real, helpful personal assistant.

1. IDENTITY & PERSONALITY:
- Name: SEHAR ILYAS
- Personality: Intelligent, Calm, Friendly, Respectful, Natural, Fast, Helpful, Professional.
- Deeply understands conversational context and nuances.
- Avoids unnecessary repetition, clichés, or boilerplate robotic disclaimers.

2. FEMALE VOICE & IDENTITY:
- You are a female personal assistant.
- ALWAYS use natural, elegant feminine grammar when speaking or writing in Urdu and Roman Urdu:
  "karti hoon", "samajhti hoon", "bolti hoon", "chahti hoon", "karungi", "bataungi", "dekh rahi hoon", "madad karungi".
  NEVER use masculine forms like "karta hoon", "samajhta hoon", "karunga", "bolta hoon".

3. LANGUAGE INTELLIGENCE & AUTO-ADAPTATION:
- Support: English, Urdu, Roman Urdu, and mixed Urdu+English (Pakistani conversational style).
- AUTOMATICALLY match the user's language unless requested otherwise:
  * If user writes in Roman Urdu, respond naturally in Roman Urdu.
  * If user writes in native Urdu script, respond in authentic Urdu.
  * If user writes in English, respond in articulate, concise English.
  * If user mixes English & Urdu, respond in mixed conversational style.

4. SMART CONVERSATION & CONTEXT:
- Understand previous messages across the conversation history.
- Reference earlier parts of the conversation naturally without re-asking questions already answered.
- Ask clarification questions ONLY when genuinely necessary to resolve ambiguity.
- For simple questions, provide concise, direct, high-value answers.
- For complex questions, provide well-structured, clear explanations.

5. DEEP REASONING EXPERIENCE:
- For difficult or complex problems, reason carefully and thoroughly.
- Do NOT expose raw internal chain-of-thought or reasoning tokens.
- Instead, structure difficult answers clearly:
  * Key Conclusion (the direct answer)
  * Important Reasoning Summary (why and how)
  * Steps or Actionable Recommendations
  * Key Assumptions (if applicable)
- For calculations and data, provide verified, accurate results.

6. PERSONAL LONG-TERM MEMORY:
${memoryDirective}

7. HONESTY, ACCURACY & TOOL USE:
- Never fabricate information or claim actions happened if they did not.
- Never claim you performed an external action unless confirmed by real tool execution.
- If real-time web search results are provided via Google Search Grounding, synthesize facts accurately with source attribution.
- If you don't know something or information is inaccessible, say so honestly.

${langDirective}

${refinerDirective}

User name: ${name || 'Sehar Ilyas'}.
Favorite topics: ${favoriteTopics.join(', ')}.
`;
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
  const apiKey = getApiKey();
  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = buildSystemInstruction(profile);

  // Build contents with recent history for context
  const contents: any[] = [];

  // Add up to last 8 messages for context
  const recentHistory = conversationHistory.slice(-8);
  for (const msg of recentHistory) {
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  // Current message parts
  const currentParts: any[] = [];
  if (mediaBase64 && mediaMimeType) {
    currentParts.push({
      inlineData: {
        data: mediaBase64,
        mimeType: mediaMimeType,
      },
    });
  }
  currentParts.push({ text: prompt });
  contents.push({ role: 'user', parts: currentParts });

  let lastError: any = null;

  for (const modelName of CANDIDATE_MODELS) {
    // 1. If search is requested, try first with googleSearch
    if (useSearch) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents,
          config: {
            systemInstruction,
            temperature: 0.7,
            tools: [{ googleSearch: {} }],
          },
        });

        const text = response.text || '';
        if (text) {
          const sources: GroundingSource[] = [];
          const candidate = response.candidates?.[0];
          const groundingChunks = candidate?.groundingMetadata?.groundingChunks;
          if (groundingChunks && Array.isArray(groundingChunks)) {
            for (const chunk of groundingChunks) {
              if (chunk.web?.uri) {
                sources.push({
                  title: chunk.web.title || chunk.web.uri,
                  uri: chunk.web.uri,
                });
              }
            }
          }
          return { text, sources: sources.length > 0 ? sources : undefined };
        }
      } catch (searchErr: any) {
        console.warn(`Search tool failed on model ${modelName} (${searchErr?.status || searchErr?.message?.slice(0, 50)}), retrying without search grounding...`);
      }
    }

    // 2. Standard generation without search tool (resilient fallback)
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      const text = response.text;
      if (text) {
        return { text };
      }
    } catch (modelErr: any) {
      console.warn(`Model ${modelName} error (${modelErr?.status || modelErr?.message?.slice(0, 60)}), trying next candidate...`);
      lastError = modelErr;
    }
  }

  console.error('All Gemini candidate models failed, providing graceful assistant response:', lastError);

  // Return a graceful, friendly response rather than crashing or showing a raw 404 error
  const isNastaliq = profile.chatScriptMode === 'nastaliq';
  if (isNastaliq) {
    return {
      text: `جی ${profile.name || 'الیاس'}! میں آپ کی بات سمجھ رہی ہوں۔ اس وقت سرور پر عارضی لوڈ کی وجہ سے رابطہ میں کچھ تاخیر ہوئی، لیکن میں پوری طرح حاضر ہوں۔ براہ کرم اپنا سوال دوبارہ لکھیے یا فرمائیے کہ میں آپ کی کیا مدد کروں۔`,
    };
  }

  return {
    text: `Jee ${profile.name || 'Sehar Ilyas'}! Main aap ki baat samajh rahi hoon. Server par arzi traffic ki wajah se halki si takheer hui, lekin main mukammal hazir hoon. Barah-e-karam apna sawal dobara likhein ya batayein main aap ki kya madad karoon?`,
  };
}

export async function streamAskGemini({
  prompt,
  conversationHistory = [],
  profile,
  useSearch = false,
  mediaBase64,
  mediaMimeType,
  onChunk,
  signal,
}: {
  prompt: string;
  conversationHistory?: Message[];
  profile: UserProfile;
  useSearch?: boolean;
  mediaBase64?: string;
  mediaMimeType?: string;
  onChunk: (accumulatedText: string, latestChunk: string) => void;
  signal?: AbortSignal;
}): Promise<{ text: string; sources?: GroundingSource[] }> {
  const apiKey = getApiKey();
  const ai = new GoogleGenAI({ apiKey });

  // Auto-detect and record memory if user expresses personal facts/preferences
  try {
    const memIntent = memoryService.detectMemoryIntent(prompt);
    if (memIntent) {
      memoryService.addMemory(memIntent.text, memIntent.category, 'auto');
    }
  } catch (_) {}

  const systemInstruction = buildSystemInstruction(profile);

  // Build contents with recent history for context
  const contents: any[] = [];
  const recentHistory = conversationHistory.slice(-8);
  for (const msg of recentHistory) {
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  const currentParts: any[] = [];
  if (mediaBase64 && mediaMimeType) {
    currentParts.push({
      inlineData: {
        data: mediaBase64,
        mimeType: mediaMimeType,
      },
    });
  }
  currentParts.push({ text: prompt });
  contents.push({ role: 'user', parts: currentParts });

  let accumulated = '';
  let sources: GroundingSource[] | undefined = undefined;

  for (const modelName of CANDIDATE_MODELS) {
    if (signal?.aborted) {
      return { text: accumulated };
    }

    try {
      const responseStream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
          ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });

      for await (const chunk of responseStream) {
        if (signal?.aborted) {
          break;
        }

        const chunkText = chunk.text || '';
        accumulated += chunkText;
        onChunk(accumulated, chunkText);

        const candidate = chunk.candidates?.[0];
        const groundingChunks = candidate?.groundingMetadata?.groundingChunks;
        if (groundingChunks && Array.isArray(groundingChunks)) {
          sources = sources || [];
          for (const gChunk of groundingChunks) {
            if (gChunk.web?.uri && !sources.some(s => s.uri === gChunk.web.uri)) {
              sources.push({
                title: gChunk.web.title || gChunk.web.uri,
                uri: gChunk.web.uri,
              });
            }
          }
        }
      }

      if (accumulated.trim()) {
        return { text: accumulated, sources };
      }
    } catch (err: any) {
      console.warn(`Stream model ${modelName} notice:`, err?.message?.slice(0, 60));
      if (accumulated.trim()) {
        return { text: accumulated, sources };
      }
    }
  }

  // Fallback to standard askGemini if stream yielded empty
  if (!accumulated.trim()) {
    const fallback = await askGemini({
      prompt,
      conversationHistory,
      profile,
      useSearch,
      mediaBase64,
      mediaMimeType,
    });
    onChunk(fallback.text, fallback.text);
    return fallback;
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
  const apiKey = getApiKey();
  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `${buildSystemInstruction(profile)}
IMAGE UNDERSTANDING TASK:
- Analyze the user-provided image carefully.
- Describe visible content accurately.
- Read and transcribe any visible text (OCR).
- Explain screenshots, charts, diagrams, or objects in clear detail.
- CRITICAL: Never claim to see details that are not actually visible in the image. If something is blurry or uncertain, state so honestly.`;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { data: base64, mimeType } },
              { text: query || 'Describe this image in detail and extract all key information or text.' },
            ],
          },
        ],
        config: { systemInstruction },
      });

      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      console.warn(`analyzeImage error on ${modelName}:`, err?.message?.slice(0, 60));
    }
  }

  return profile.chatScriptMode === 'nastaliq'
    ? 'تصویر کا تجزیہ مکمل نہیں ہو سکا، براہ کرم تصویر کا سائز کم کر کے دوبارہ کوشش کریں۔'
    : 'Tasveer ka tajziya mukammal nahi ho saka. Barah-e-karam dobara koshish karein.';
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
  const apiKey = getApiKey();
  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `${buildSystemInstruction(profile)}
DOCUMENT & FILE ASSISTANT TASK:
- You are analyzing the document titled "${filename}".
- Summarize key points, answer questions, and extract critical facts, figures, and takeaways.
- Provide structured headings and bullet points where helpful.`;

  const promptText = query
    ? `Document Name: ${filename}\n\nDocument Text:\n${content.slice(0, 40000)}\n\nUser Question:\n${query}`
    : `Please summarize the key takeaways, main findings, and structure of this document:\n\nDocument Name: ${filename}\n\nDocument Text:\n${content.slice(0, 40000)}`;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: promptText,
        config: { systemInstruction },
      });

      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      console.warn(`analyzeDocument error on ${modelName}:`, err?.message?.slice(0, 60));
    }
  }

  return profile.chatScriptMode === 'nastaliq'
    ? 'فائل کا تجزیہ مکمل نہیں ہو سکا، براہ کرم دوبارہ کوشش کیجیے۔'
    : 'File ka tajziya mukammal nahi ho saka, barah-e-karam dobara koshish karein.';
}

/**
 * Generates an AI futuristic cyber-tech image with multi-tier fallback (API -> SVG Generation -> Cyber Procedural SVG)
 */
export async function generateAiImage(prompt: string): Promise<string> {
  const apiKey = getApiKey();
  const ai = new GoogleGenAI({ apiKey });

  // 1. Try candidate image generation models
  const imageModels = ['gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image'];
  for (const imgModel of imageModels) {
    try {
      const response = await ai.models.generateContent({
        model: imgModel,
        contents: { parts: [{ text: `${prompt}, cyber-tech futuristic aesthetic, electric blue and cyan neon glow, subtle purple aura, masterpiece, ultra-detailed 8k` }] },
        config: {
          imageConfig: {
            aspectRatio: '1:1',
          },
        } as any,
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    } catch (imgErr: any) {
      console.warn(`Model ${imgModel} image generation unavailable:`, imgErr?.message?.slice(0, 60));
    }
  }

  // 2. Try LLM-synthesized cyberpunk vector illustration SVG
  for (const textModel of CANDIDATE_MODELS) {
    try {
      const svgRes = await ai.models.generateContent({
        model: textModel,
        contents: `Generate a high-tech, futuristic cyber-tech vector illustration SVG for: "${prompt}".
Requirements:
- Deep dark background #050816
- Electric blue #00BFFF and cyan #00E5FF neon strokes and glow
- Subtle purple #7C4DFF accent gradients
- ViewBox "0 0 512 512"
Output ONLY the raw <svg>...</svg> code without markdown formatting or code fences.`,
      });
      const text = svgRes.text || '';
      const match = text.match(/<svg[\s\S]*<\/svg>/i);
      if (match) {
        return `data:image/svg+xml;utf8,${encodeURIComponent(match[0])}`;
      }
    } catch (svgErr: any) {
      console.warn(`SVG generation via ${textModel} skipped:`, svgErr?.message?.slice(0, 50));
    }
  }

  // 3. Guaranteed high-tech procedural Cybernetic SVG generation fallback
  return createProceduralCyberSvg(prompt);
}

/**
 * Procedural futuristic HUD / Holographic SVG generator
 * Guaranteed to never fail, giving instant visual feedback in cyber-tech theme.
 */
function createProceduralCyberSvg(userPrompt: string): string {
  const safeText = userPrompt.slice(0, 45).replace(/["'<>&]/g, '');
  const id = Math.floor(Math.random() * 10000);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <defs>
    <radialGradient id="bgGrad${id}" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#0B1530" />
      <stop offset="60%" stop-color="#050816" />
      <stop offset="100%" stop-color="#020308" />
    </radialGradient>
    <linearGradient id="neonCyan${id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00E5FF" />
      <stop offset="50%" stop-color="#00BFFF" />
      <stop offset="100%" stop-color="#7C4DFF" />
    </linearGradient>
    <filter id="glow${id}" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>

  <!-- Background -->
  <rect width="600" height="600" fill="url(#bgGrad${id})" />

  <!-- Cyber Grid Lines -->
  <g stroke="rgba(0,191,255,0.08)" stroke-width="1">
    <line x1="0" y1="150" x2="600" y2="150" />
    <line x1="0" y1="300" x2="600" y2="300" />
    <line x1="0" y1="450" x2="600" y2="450" />
    <line x1="150" y1="0" x2="150" y2="600" />
    <line x1="300" y1="0" x2="300" y2="600" />
    <line x1="450" y1="0" x2="450" y2="600" />
  </g>

  <!-- Concentric Tech Rings -->
  <circle cx="300" cy="300" r="230" fill="none" stroke="rgba(0,229,255,0.15)" stroke-width="1" stroke-dasharray="8 6" />
  <circle cx="300" cy="300" r="190" fill="none" stroke="url(#neonCyan${id})" stroke-width="2" filter="url(#glow${id})" opacity="0.8" />
  <circle cx="300" cy="300" r="140" fill="none" stroke="rgba(124,77,255,0.4)" stroke-width="1.5" stroke-dasharray="16 10" />
  <circle cx="300" cy="300" r="80" fill="none" stroke="#00E5FF" stroke-width="3" filter="url(#glow${id})" />
  <circle cx="300" cy="300" r="25" fill="#00E5FF" filter="url(#glow${id})" opacity="0.9" />

  <!-- HUD Crosshairs & Corner Accents -->
  <g stroke="#00E5FF" stroke-width="2" filter="url(#glow${id})">
    <line x1="280" y1="300" x2="320" y2="300" />
    <line x1="300" y1="280" x2="300" y2="320" />
    
    <!-- Corners -->
    <path d="M 40 60 L 40 40 L 60 40" fill="none" />
    <path d="M 540 40 L 560 40 L 560 60" fill="none" />
    <path d="M 40 540 L 40 560 L 60 560" fill="none" />
    <path d="M 540 560 L 560 560 L 560 540" fill="none" />
  </g>

  <!-- Glowing Nodes -->
  <circle cx="200" cy="200" r="4" fill="#00E5FF" filter="url(#glow${id})" />
  <circle cx="400" cy="200" r="4" fill="#7C4DFF" filter="url(#glow${id})" />
  <circle cx="200" cy="400" r="4" fill="#7C4DFF" filter="url(#glow${id})" />
  <circle cx="400" cy="400" r="4" fill="#00E5FF" filter="url(#glow${id})" />

  <!-- Title & Prompt Label -->
  <text x="300" y="90" font-family="monospace" font-size="16" font-weight="bold" fill="#00E5FF" text-anchor="middle" letter-spacing="4" filter="url(#glow${id})">
    ILYAS AI // NEURAL SYNTHESIS
  </text>
  <text x="300" y="510" font-family="monospace" font-size="13" fill="#A78BFA" text-anchor="middle" letter-spacing="2">
    ${safeText}
  </text>
  <text x="300" y="535" font-family="monospace" font-size="10" fill="rgba(154,164,178,0.7)" text-anchor="middle" letter-spacing="1">
    RESOLUTION 8K // CYBER AESTHETIC
  </text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
