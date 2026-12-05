import { ChatScriptMode } from '../types';

export function isUrduScript(text: string): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF]/.test(text);
}

export function formatMessageForScriptMode(
  text: string,
  _mode: ChatScriptMode
): string {
  if (!text) return '';
  return text.trim();
}
