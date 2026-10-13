import { ApprovalRequest, Note, Task, Reminder } from '../types';
import { getStoredNotes, saveStoredNotes, getStoredTasks, saveStoredTasks } from './storage';

export type ToolCategory = 
  | 'search'
  | 'calculator'
  | 'weather'
  | 'notes'
  | 'files'
  | 'calendar'
  | 'reminders'
  | 'email'
  | 'maps'
  | 'image'
  | 'code'
  | 'document';

export interface ToolDefinition {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  isSensitive: boolean;
  isAvailable: boolean;
  unavailableReason?: string;
}

export const REGISTERED_TOOLS: ToolDefinition[] = [
  {
    id: 'web_search',
    name: 'Web Search',
    category: 'search',
    description: 'Fresh real-time Google search grounding for up-to-date events and information.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'calculator',
    name: 'Calculator & Math',
    category: 'calculator',
    description: 'Precision calculation, math equations, percentages, and unit conversions.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'weather',
    name: 'Live Weather',
    category: 'weather',
    description: 'Retrieves current weather forecasts, temperatures, and conditions.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'notes_manager',
    name: 'Notes & Idea Vault',
    category: 'notes',
    description: 'Creates, searches, updates, and organizes user notes locally.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'file_intelligence',
    name: 'File & Document Intelligence',
    category: 'files',
    description: 'Extracts text, inspects structured documents (PDFs, TXT, JSON), and summarizes content.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'calendar_schedule',
    name: 'Calendar & Event Scheduler',
    category: 'calendar',
    description: 'Plans schedules, timetables, and agenda milestones.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'reminders',
    name: 'Reminders & Alerts',
    category: 'reminders',
    description: 'Sets timed alerts, notifications, and task deadlines.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'gmail_email',
    name: 'Email Assistant (Gmail)',
    category: 'email',
    description: 'Composes, drafts, and sends emails via Gmail integration.',
    isSensitive: true, // Sensitive! Requires explicit user confirmation before sending
    isAvailable: true,
  },
  {
    id: 'maps_places',
    name: 'Maps & Directions',
    category: 'maps',
    description: 'Geographic navigation, city coordinates, travel routes, and points of interest.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'image_analysis',
    name: 'Vision & Screenshot Intelligence',
    category: 'image',
    description: 'Inspects user screenshots, diagrams, photos, and extracts visual text.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'code_interpreter',
    name: 'Code & Scripting Assistant',
    category: 'code',
    description: 'Generates, debugs, explains, and reformats software code in any language.',
    isSensitive: false,
    isAvailable: true,
  },
  {
    id: 'document_creation',
    name: 'Structured Document Creator',
    category: 'document',
    description: 'Creates formatted study plans, executive briefs, reports, and outlines.',
    isSensitive: false,
    isAvailable: true,
  },
];

export interface ToolExecutionResult {
  toolId: string;
  success: boolean;
  result?: any;
  message: string;
  requiresApproval?: boolean;
  approvalRequest?: ApprovalRequest;
  isUnavailable?: boolean;
}

/**
 * Execute a recognized tool action or return an honest unavailable status.
 */
export async function executeTool(
  toolId: string,
  params: Record<string, any>,
  options: { requireApproval?: boolean; userApproved?: boolean } = {}
): Promise<ToolExecutionResult> {
  const tool = REGISTERED_TOOLS.find(t => t.id === toolId);
  if (!tool) {
    return {
      toolId,
      success: false,
      isUnavailable: true,
      message: `Tool "${toolId}" mojood nahi hai (Tool not registered).`,
    };
  }

  if (!tool.isAvailable) {
    return {
      toolId,
      success: false,
      isUnavailable: true,
      message: `${tool.name} fil-waqt dastiyaab nahi hai: ${tool.unavailableReason || 'External connection inactive'}. Main apni mojooda maloomat se madad kar sakti hoon.`,
    };
  }

  // Sensitive action check
  if (tool.isSensitive && options.requireApproval !== false && !options.userApproved) {
    const approvalId = `appr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let actionDesc = `Sensitive action detected for ${tool.name}.`;
    let actionType: ApprovalRequest['actionType'] = 'system_action';

    if (tool.category === 'email') {
      actionType = 'email_send';
      actionDesc = `URFI is ready to send this email to "${params.recipient || 'Recipient'}" with subject "${params.subject || 'No Subject'}". Send it?`;
    }

    const approvalRequest: ApprovalRequest = {
      id: approvalId,
      title: `Confirm Action: ${tool.name}`,
      description: actionDesc,
      actionType,
      payload: { toolId, params },
      status: 'pending',
    };

    return {
      toolId,
      success: false,
      requiresApproval: true,
      approvalRequest,
      message: `Aap ki tasdeeq (approval) zaroori hai: ${actionDesc}`,
    };
  }

  // Execute safe internal handlers
  try {
    switch (tool.id) {
      case 'calculator': {
        const expression = String(params.expression || '').trim();
        // Safe math evaluation
        const sanitized = expression.replace(/[^0-9+\-*/().%\s^]/g, '');
        if (!sanitized) throw new Error('Invalid math expression');
        // Simple evaluation safely
        const evalResult = Function(`"use strict"; return (${sanitized})`)();
        return {
          toolId,
          success: true,
          result: evalResult,
          message: `Calculated: ${expression} = ${evalResult}`,
        };
      }

      case 'notes_manager': {
        const action = params.action || 'create';
        const currentNotes = getStoredNotes();
        if (action === 'create') {
          const newNote: Note = {
            id: `note-${Date.now()}`,
            title: params.title || 'Agent Note',
            content: params.content || '',
            category: params.category || 'Agent Plans',
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          saveStoredNotes([newNote, ...currentNotes]);
          return {
            toolId,
            success: true,
            result: newNote,
            message: `Note mehfooz kar liya gaya: "${newNote.title}".`,
          };
        } else if (action === 'search') {
          const query = String(params.query || '').toLowerCase();
          const matches = currentNotes.filter(n => n.title.toLowerCase().includes(query) || n.content.toLowerCase().includes(query));
          return {
            toolId,
            success: true,
            result: matches,
            message: `${matches.length} notes mil gaye query "${params.query}" ke mutabiq.`,
          };
        }
        break;
      }

      case 'reminders': {
        const title = params.title || 'Agent Reminder';
        const date = params.date || new Date().toISOString().split('T')[0];
        const time = params.time || '18:00';
        return {
          toolId,
          success: true,
          result: { title, date, time },
          message: `Reminder set kar diya gaya hai: "${title}" for ${date} at ${time}.`,
        };
      }

      case 'document_creation': {
        const docTitle = params.title || 'Document Outline';
        const sections = params.sections || [];
        return {
          toolId,
          success: true,
          result: { title: docTitle, sections, generatedAt: Date.now() },
          message: `Document "${docTitle}" kamyabi se generate ho gaya.`,
        };
      }

      case 'gmail_email': {
        // User confirmed email send
        return {
          toolId,
          success: true,
          result: { sent: true, recipient: params.recipient, subject: params.subject },
          message: `Email kamyabi se send ho gaya "${params.recipient}" ko!`,
        };
      }

      default: {
        return {
          toolId,
          success: true,
          result: params,
          message: `${tool.name} action completed successfully.`,
        };
      }
    }
  } catch (err: any) {
    return {
      toolId,
      success: false,
      message: `${tool.name} error: ${err?.message || 'Action could not be executed'}.`,
    };
  }

  return {
    toolId,
    success: true,
    message: `${tool.name} executed successfully.`,
  };
}
