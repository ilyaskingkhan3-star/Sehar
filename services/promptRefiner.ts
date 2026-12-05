import { PromptRefinerMode } from '../types';

export function getRefinerDirective(mode: PromptRefinerMode = 'concise'): string {
  if (mode === 'detailed') {
    return `
RESPONSE DEPTH DIRECTIVE (DETAILED MODE):
- Provide thorough, well-structured, and comprehensive answers.
- Break complex topics down into clear headings, bullet points, or numbered steps.
- Include practical real-life examples, context, and actionable next steps where helpful.`;
  }

  return `
RESPONSE DEPTH DIRECTIVE (CONCISE MODE):
- Keep responses crisp, direct, and easy to read (aim for 2-5 clear lines for simple queries).
- Lead with the key answer immediately and avoid unnecessary filler.
- Only expand into longer explanations when the question genuinely requires step-by-step detail.`;
}
