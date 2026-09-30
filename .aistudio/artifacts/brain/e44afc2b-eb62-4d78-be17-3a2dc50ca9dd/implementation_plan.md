# URFI AI - Premium Mobile-First Redesign with Clean Pashto Language

Complete UI transformation of the AI assistant into "URFI AI" featuring a solid pitch-black canvas, pure teal green accents, crisp white typography, zero gradients, emoji iconography, mobile-first ChatGPT-style layout, and native + Roman Clean Pashto language capabilities.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following decisions were clarified and confirmed across the interactive alignment sessions:

- **Confirmed Decision 1 (Clean Pashto Language Activation)**: URFI AI will automatically detect Pashto queries (spoken voice or written text in either Roman Pashto or native Pashto script) and reply immediately in clean, respectful Pashto. A Pashto language option (`ps` / `roman-ps`) will also be selectable in Settings.
- **Confirmed Decision 2 (Pashto Script Flexibility)**: Responses support both Roman Pashto (e.g., *"Pa khair raghlay Ilyas jana, sanga ye? Za staso khidmat ta hazira yam"*) and authentic native Pashto script (*"په خیر راغلې، څنګه یاست؟"*) based on how the user initiates or prefers.
- **Confirmed Decision 3 (Quick Action Cards)**: Quick action cards (`AI Chat`, `Voice Assistant`, `Web Search`, `Weather`, `Translation`, `Settings`) on the Home screen send quick prompt starters into the AI chat stream or trigger dedicated views directly.
- **Confirmed Decision 4 (Visual Theme)**: Strict zero-gradient policy. Solid deep black background (`#000000`), solid dark charcoal surfaces (`#121212`, `#18181B`), vibrant solid teal green accents (`#14B8A6`, `#0D9488`, `#2DD4BF`), and clean white text (`#FFFFFF`, `#F4F4F5`).
- **Iconography**: Clean emojis (`💬`, `🎙️`, `🔍`, `🌤️`, `🌐`, `⚙️`) instead of complex SVG icons.

---

## 1. Overview & Core Concept

```
┌─────────────────────────────────────────────────────────┐
│                       URFI AI                           │
│     [ 〰️ URFI AI 〰️ ]                    [ ⚙️ Settings ] │
│                                                         │
│   Assalam-o-Alaikum, Ilyas!                             │
│   Your Personal AI Assistant                            │
│   (پښتو · Roman Urdu · English)                         │
│                                                         │
│   ┌───────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ │
│   │💬 Chat│ │🎙️ Voice│ │🔍Search│ │🌤️Weath│ │🌐 Trans│ │
│   └───────┘ └────────┘ └────────┘ └────────┘ └────────┘ │
│                                                         │
│   [ 💬 User: Sanga ye Ilyas pathan?                   ] │
│   [ 🤖 URFI: Der kha, der manana! Za theek yam...     ] │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ 🎙️  Ask URFI anything...                         ➤ │ │
│ └─────────────────────────────────────────────────────┘ │
│   [ 🏠 Home ]    [ 💬 Chat ]    [ 🎙️ Voice ]   [ ⚙️ Set ] │
└─────────────────────────────────────────────────────────┘
```

- **What It Does**: Provides an ultra-fast, mobile-first personal AI assistant for Ilyas Khan. It fluently speaks and understands clean, respectful Pashto (پښتو / Pakhtun adab), Roman Urdu, Urdu, and English, with conversational AI, live search, voice dialogue, and weather updates.
- **Target Audience / Persona**: Mobile users and Pathans who appreciate respectful Pashtunwali greetings, clean Pashto vocabulary, and rapid assistance in Roman Urdu and English.
- **Key Value**: Distinctive high-contrast dark aesthetic with zero visual clutter, combined with culturally respectful Pashto intelligence.

---

## 2. Visual System & Mobile-First Aesthetic Foundation

### Color Palette (Strict No-Gradients Rule)
- **Primary Canvas**: Pure solid black (`#000000`)
- **Card & Surface Background**: Dark charcoal surface (`#121212`, `#18181B`)
- **Card Borders**: Hairline solid border (`#27272A` / `#333333`)
- **Brand Accent**: Solid vibrant teal green (`#14B8A6` / `#0D9488` / `#2DD4BF`)
- **Accent Hover / Active**: Solid bright teal (`#2DD4BF`)
- **Text Hierarchy**:
  - Primary Headlines: Pure white (`#FFFFFF`, font weight 700)
  - Subtitles & Body: Off-white (`#F4F4F5`, font weight 400/500)
  - Secondary / Muted: Neutral gray (`#A1A1AA`, font weight 400)

### Touch Ergonomics
- Minimum touch hitbox: $48 \times 48\text{px}$ for primary microphone and send controls.
- Chat input: Full-width rounded-full pill container anchored at bottom.
- 4-tab mobile bottom navigation bar (`Home`, `Chat`, `Voice`, `Settings`).

---

## 3. Screen-by-Screen Architecture & UX Flows

### A. Top App Header
- Brand lockup: `URFI AI` with solid teal sound wave mark `〰️` or geometric solid bars.
- Live status indicator: Solid green dot (`● ONLINE`).
- Settings trigger shortcut button with emoji `⚙️`.

### B. Home Screen Hero & Action Grid
- **Hero Title**: "Assalam-o-Alaikum, Ilyas!"
- **Subtitle**: "Your Personal AI Assistant"
- **Quick Action Cards**:
  1. `💬 AI Chat`: "Ask in Urdu, Pashto or English"
  2. `🎙️ Voice Assistant`: "Hands-free voice talk"
  3. `🔍 Web Search`: "Live Google search"
  4. `🌤️ Weather`: "Live temperature & forecast"
  5. `🌐 Translation`: "Pashto, Urdu & English"
  6. `⚙️ Settings`: "Preferences & voice"

### C. Chat Stream on Home Screen
- Clean message bubble feed:
  - User messages: Solid teal green background (`bg-[#0D9488] text-white rounded-2xl rounded-tr-sm`).
  - URFI AI responses: Solid dark surface (`bg-[#18181B] text-white border border-[#27272A] rounded-2xl rounded-tl-sm`).
- Support for RTL text when rendering native Pashto script (`dir="rtl"`).

### D. Large Rounded Mobile Chat Input
- Container: Solid dark surface (`bg-[#18181B] border border-[#27272A] focus-within:border-[#14B8A6] rounded-full`).
- Left action: Solid teal circular microphone button (`🎙️`).
- Center: Text input with placeholder `"Ask URFI anything..."`.
- Right action: Modern solid send button (`➤` / `↑`).

### E. Bottom Navigation Bar
- 4 primary tabs:
  1. `🏠 Home`
  2. `💬 Chat`
  3. `🎙️ Voice`
  4. `⚙️ Settings`

---

## 4. Pashto Language & Cultural Intelligence Engine

- **System Instruction Update (`services/geminiService.ts`)**:
  - Add explicit directive for Clean Pashto (پښتو) and Pakhtun adab:
    - Recognize Roman Pashto words (e.g. *sanga ye*, *dera manana*, *pa khair*, *kha yast*, *sta sa kar de*, *tashakor*, *manana*) and native Pashto script.
    - Respond in respectful, clean, and polite Pashto (using soft feminine grammar: *Za staso khidmat kigi*, *kha yam*, *karum*, *der khushala shwam*).
    - Respectful address to Ilyas Khan (e.g. *Ilyas Lala*, *Ilyas Khan*, *Ilyas jan*).
- **Types Update (`types.ts`)**:
  - Extend `UserLanguage` to include `'ps'` (Pashto script) and `'roman-ps'` (Roman Pashto).
- **Settings Screen (`components/SettingsScreen.tsx`)**:
  - Add Pashto (پښتو) and Roman Pashto options to the language selection panel.

---

## 5. Technical Strategy & Integration Preservation

- **Zero API Breakages**: Keep `@google/genai` calls, model names (`gemini-3.8-flash`, etc.), audio utilities, storage helpers, and weather services intact.
- **CSS Overhaul**: Remove gradients across the whole application, enforcing solid black, solid teal, and solid charcoal surfaces.
- **Emoji Modernization**: Use high-quality standard emojis for crisp, lightweight, and modern mobile visuals.

---

## 6. Verification & Testing Plan

1. **Compilation Check**: Run `compile_applet` and `lint_applet` to confirm error-free build.
2. **Pashto Language Verification**:
   - Send greeting in Roman Pashto: *"Salam Ilyas yam, sanga ye?"* -> Verify URFI AI responds in warm, clean Roman Pashto.
   - Send question in native Pashto: *"سلام! ته څوک یې؟"* -> Verify URFI AI responds in clean native Pashto script.
3. **UI Responsiveness & Buttons**:
   - Verify Home screen layout: hero text, sound wave icon, quick action cards, chat stream, large rounded chat input with mic and send buttons.
   - Verify bottom navigation bar 4 tabs: `Home`, `Chat`, `Voice`, `Settings`.
   - Verify all buttons work with working click/touch handlers.
