export type UserLanguage = 'ur' | 'roman-ur' | 'en' | 'ps' | 'roman-ps';

export type ChatScriptMode = 'roman' | 'nastaliq';

export type PromptRefinerMode = 'concise' | 'detailed';

export type ThemeMode = 'ilyas-cyber' | 'neural-aurora' | 'urfi-futuristic' | 'dark' | 'light' | 'sunset-gold' | 'cyber-violet' | 'dynamic-mood' | 'time-of-day';

export type TTSEngineMode = 'auto' | 'gemini' | 'browser';

export interface TTSState {
  isSpeaking: boolean;
  isPaused: boolean;
  activeText?: string;
  activeMessageId?: string;
  engineMode: 'gemini' | 'browser' | 'idle';
  voice: string;
  audioLevel: number;
}

export interface UserProfile {
  name: string;
  language: UserLanguage;
  voice: string;
  theme: ThemeMode;
  favoriteTopics: string[];
  speechRate?: number;
  voicePitch?: number;
  autoSpeak?: boolean;
  ttsEngineMode?: TTSEngineMode;
  chatScriptMode?: ChatScriptMode;
  promptRefinerMode?: PromptRefinerMode;
  agentMode?: boolean;
  requireApproval?: boolean;
  memoryEnabled?: boolean;
  temporaryChat?: boolean;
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
  size?: number;
  extractedText?: string;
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

export type AgentState = 
  | 'idle' 
  | 'thinking' 
  | 'planning' 
  | 'executing' 
  | 'completed' 
  | 'waiting_approval' 
  | 'failed';

export interface AgentStep {
  id: string;
  title: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'waiting_approval';
  detail?: string;
  output?: string;
  tool?: string;
}

export interface ApprovalRequest {
  id: string;
  title: string;
  description: string;
  actionType: 'email_send' | 'file_delete' | 'system_action' | 'data_clear' | 'calendar_create';
  payload?: any;
  status: 'pending' | 'approved' | 'rejected';
}

export interface AgentPlan {
  id: string;
  goal: string;
  status: AgentState;
  steps: AgentStep[];
  currentStepIndex: number;
  createdAt: number;
  completedAt?: number;
  resultSummary?: string;
  approvalRequest?: ApprovalRequest;
}

export interface AgentTask {
  id: string;
  name: string;
  goal: string;
  status: 'queued' | 'running' | 'waiting_approval' | 'completed' | 'failed';
  progress: number; // 0-100
  steps: AgentStep[];
  createdAt: number;
  completedAt?: number;
  result?: string;
  approvalRequest?: ApprovalRequest;
  category?: string;
}

export interface MemoryItem {
  id: string;
  key: string;
  value: string;
  category?: 'preference' | 'personal' | 'context' | 'instruction';
  createdAt: number;
  updatedAt: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'jarvis';
  text: string;
  timestamp: number;
  sources?: GroundingSource[];
  media?: MessageMedia;
  script?: ChatScriptMode;
  refinerMode?: PromptRefinerMode;
  plan?: AgentPlan;
  approvalRequest?: ApprovalRequest;
  isStreaming?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  pinned?: boolean;
  isTemporary?: boolean;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  tags?: string[];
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

export type ActiveView = 
  | 'home'
  | 'dashboard' 
  | 'chat' 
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

