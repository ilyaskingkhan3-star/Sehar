export type UserLanguage = 'ur' | 'roman-ur' | 'en' | 'hi' | 'sd' | 'ps' | 'roman-ps';

export type ThemeMode =
  | 'deep-black-emerald'
  | 'navy-gold'
  | 'chatgpt-pro'
  | 'holographic-cyber'
  | 'quantum-gold'
  | 'crimson-amber'
  | 'ilyas-cyber'
  | 'neural-aurora'
  | 'dynamic-mood'
  | 'urfi-futuristic'
  | 'dark'
  | 'light'
  | 'sunset-gold'
  | 'cyber-violet'
  | 'time-of-day';

export type AppearanceMode = 'dark' | 'light' | 'system' | 'custom';
export type ChatFontSize = 'small' | 'medium' | 'large';
export type ResponseLength = 'short' | 'balanced' | 'detailed';
export type ConversationStyle = 'warm' | 'professional' | 'formal' | 'casual' | 'concise' | 'creative';
export type ChatBackgroundStyle = 'chatgpt-clean' | 'obsidian' | 'gold-glow' | 'olive-mist' | 'slate-minimal' | 'portrait-tint';

export interface FavoriteAnswer {
  id: string;
  messageId: string;
  conversationId?: string;
  conversationTitle: string;
  text: string;
  savedAt: number;
}

export type ChatScriptMode = 'roman' | 'nastaliq';

export type PromptRefinerMode = 'concise' | 'detailed';

export type TTSEngineMode = 'auto' | 'gemini' | 'browser';

export type LiveTransportMode = 'duplex-auto' | 'hd-turn';
export type LiveActiveTransport = 'duplex-live' | 'hd-turn' | 'browser-fallback';

export interface NotificationPreferences {
  alarms: boolean;
  reminders: boolean;
  assistant: boolean;
}

export interface TTSState {
  isSpeaking: boolean;
  isPaused: boolean;
  activeText?: string;
  activeMessageId?: string;
  engineMode: 'idle' | 'gemini' | 'browser';
  voice: string;
  audioLevel: number;
  playbackProgress?: number;
  playbackDurationMs?: number;
}

export type SmartVoiceState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'THINKING'
  | 'SPEAKING'
  | 'INTERRUPTED'
  | 'ERROR';

export interface UserProfile {
  name: string;
  nickname?: string;
  avatarUrl?: string;
  language: UserLanguage;
  voice: string;
  theme: ThemeMode;
  appearanceMode?: AppearanceMode;
  accentColor?: string;
  chatBackground?: ChatBackgroundStyle;
  fontSize?: ChatFontSize;
  personality?: string;
  customInstructions?: string;
  responseLength?: ResponseLength;
  smartResponse?: boolean;
  conversationStyle?: ConversationStyle;
  pinnedMood?: UrfiMoodType | null;
  favoriteTopics: string[];
  speechRate?: number;
  voicePitch?: number;
  autoSpeak?: boolean;
  handsFreeContinuous?: boolean;
  ttsEngineMode?: TTSEngineMode;
  liveTransportMode?: LiveTransportMode;
  chatScriptMode?: ChatScriptMode;
  promptRefinerMode?: PromptRefinerMode;
  agentMode?: boolean;
  requireApproval?: boolean;
  memoryEnabled?: boolean;
  temporaryChat?: boolean;
  notificationsEnabled?: boolean;
  notificationPrefs?: NotificationPreferences;
  soundEffectsEnabled?: boolean;
  appLockEnabled?: boolean;
  wakeWordConfig?: WakeWordConfig;
}

export type PermissionKey =
  | 'microphone'
  | 'contacts'
  | 'notifications_read'
  | 'notifications_post'
  | 'phone_calls'
  | 'app_launcher';

export type PermissionRuntimeStatus =
  | 'granted'
  | 'prompt'
  | 'denied'
  | 'apk-required'
  | 'unsupported';

export type PermissionConsentMap = Record<PermissionKey, boolean>;

export interface QuickContact {
  id: string;
  name: string;
  phone: string;
  alias?: string;
  whatsappEnabled?: boolean;
  source?: 'manual' | 'picker' | 'android';
  updatedAt: number;
}

export interface InstalledMobileApp {
  packageName: string;
  label: string;
  category?: string;
}

export type MobileActionType =
  | 'whatsapp'
  | 'call'
  | 'open_app'
  | 'device_setting'
  | 'read_notifications'
  | 'flashlight'
  | 'volume'
  | 'maps_navigation';

export type WhatsAppWorkflowStep =
  | 'awaiting_contact'
  | 'awaiting_message'
  | 'awaiting_confirmation';

export type WhatsAppDeliveryPreference = 'auto' | 'cloud-api' | 'whatsapp-app';

export interface PendingMobileAction {
  id: string;
  type: MobileActionType;
  originalQuery: string;
  recipientName?: string;
  phoneNumber?: string;
  messageBody?: string;
  targetAppId?: string;
  targetAppLabel?: string;
  targetPackageName?: string;
  settingKey?:
    | 'wifi'
    | 'bluetooth'
    | 'sound'
    | 'display'
    | 'battery'
    | 'location'
    | 'storage'
    | 'date_time'
    | 'accessibility'
    | 'apps'
    | 'app_info'
    | 'notification_access'
    | 'general';
  flashlightEnabled?: boolean;
  volumeStream?: 'media' | 'ring' | 'alarm' | 'call';
  volumePercent?: number;
  volumeDirection?: 'up' | 'down' | 'mute';
  mapsDestination?: string;
  mapsMode?: 'search' | 'navigate';
  matchedContacts?: QuickContact[];
  workflowStep?: WhatsAppWorkflowStep;
  preferredChannel?: WhatsAppDeliveryPreference;
  permissionRequired: PermissionKey;
  createdAt: number;
}

export interface MobileActionLog {
  id: string;
  type: MobileActionType;
  target: string;
  summary: string;
  outcome: 'sent' | 'opened-tap-send' | 'launched' | 'cancelled' | 'failed';
  channel: 'capacitor-android' | 'web-deep-link' | 'whatsapp-cloud-api' | 'in-app';
  messageId?: string;
  deliveryStatus?: 'accepted' | 'sent' | 'delivered' | 'read' | 'failed' | 'manual-pending';
  detail?: string;
  timestamp: number;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface MessageMedia {
  url: string;
  type: 'image' | 'video' | 'file';
  name?: string;
  mimeType?: string;
  contentText?: string;
}

export type UrfiMoodType = 
  | 'happy' 
  | 'neutral' 
  | 'concerned' 
  | 'cheerful' 
  | 'analytical' 
  | 'empathetic' 
  | 'creative' 
  | 'focused' 
  | 'serene';

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'jarvis';
  text: string;
  timestamp: number;
  sources?: GroundingSource[];
  media?: MessageMedia;
  script?: ChatScriptMode;
  refinerMode?: PromptRefinerMode;
  editedAt?: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  pinned?: boolean;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
}

export type TaskCategory = 'Work' | 'Personal' | 'Urgent';

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  category?: TaskCategory | string;
  dueDate?: string;
  createdAt: number;
}

export interface Reminder {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  completed: boolean;
  notified?: boolean;
  createdAt: number;
}

export interface Alarm {
  id: string;
  label: string;
  time: string; // HH:mm (24h)
  date: string; // YYYY-MM-DD
  triggerAt: number; // epoch ms
  enabled: boolean;
  triggered?: boolean;
  createdAt: number;
}

export interface WeatherDayForecast {
  day: string;
  tempMax: number;
  tempMin: number;
  condition: string;
  icon?: string;
}

export interface WeatherData {
  city: string;
  country: string;
  temp: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  feelsLike: number;
  uvIndex: number;
  summaryUrdu?: string;
  summaryRoman?: string;
  summaryEnglish?: string;
  forecast: WeatherDayForecast[];
}

export type NewsCategory = 'Pakistan' | 'Technology' | 'World' | 'Sports';

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  category: NewsCategory;
  source: string;
  time: string;
  url?: string;
  badge?: string;
}

export interface GeminiVoice {
  name: string;
  gender: 'female' | 'male' | 'neutral';
  tone: string;
  toneRomanUrdu?: string;
  description: string;
  isUrduOptimized?: boolean;
  samplePhraseUrdu?: string;
  samplePhraseRoman?: string;
  source?: 'api' | 'live-catalog';
}

export enum ConnectionStatus {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR'
}

export interface LiveState {
  status: ConnectionStatus;
  isListening: boolean;
  error?: string;
}

export type PrimaryTab = 'home' | 'chat' | 'smart-control' | 'history' | 'explore' | 'settings';

export type ActiveView = 
  | 'home'
  | 'dashboard' 
  | 'chat' 
  | 'history'
  | 'explore'
  | 'live-listen'
  | 'voice' 
  | 'search' 
  | 'weather' 
  | 'news' 
  | 'notes' 
  | 'tasks' 
  | 'reminders' 
  | 'image' 
  | 'files' 
  | 'settings' 
  | 'profile';

export interface WakeWordConfig {
  enabled: boolean;
  phrase: string;
  autoConnectLive: boolean;
  playChime: boolean;
  sensitivity: 'loose' | 'standard' | 'strict';
}
