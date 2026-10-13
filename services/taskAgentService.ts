import { AgentTask, AgentStep, ApprovalRequest } from '../types';

const AGENT_TASKS_STORAGE_KEY = 'urfi_agent_tasks';

export function getAgentTasks(): AgentTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AGENT_TASKS_STORAGE_KEY);
    if (!raw) {
      // Seed realistic initial tasks to show system capabilities
      const initialTasks: AgentTask[] = [
        {
          id: 'task-init-1',
          name: 'Kal Ka Complete Schedule & Routine Plan',
          goal: 'Mere liye kal ka complete plan aur timetable bana do',
          status: 'completed',
          progress: 100,
          category: 'Planning',
          steps: [
            { id: 's-1', title: 'Goal Analysis & Objective Framing', status: 'completed' },
            { id: 's-2', title: 'Task Categorization & Priority Weighting', status: 'completed' },
            { id: 's-3', title: 'Time Block & Schedule Generation', status: 'completed' },
            { id: 's-4', title: 'Final Review & Plan Delivery', status: 'completed' },
          ],
          createdAt: Date.now() - 3600000 * 4,
          completedAt: Date.now() - 3600000 * 3.8,
          result: 'Subah 8:00 AM se Shaam 9:00 PM tak ka mutawazan schedule tayyar hai: Deep Work, Lunch, AI Review aur Exercise blocks shamil hain.',
        },
        {
          id: 'task-init-2',
          name: 'Taza Tareen AI Research & Pakistan Tech Brief',
          goal: 'Search for recent generative AI and technology breakthroughs',
          status: 'completed',
          progress: 100,
          category: 'Research',
          steps: [
            { id: 's-1', title: 'Query Decomposition', status: 'completed' },
            { id: 's-2', title: 'Web Data Retrieval', status: 'completed' },
            { id: 's-3', title: 'Fact Cross-Verification', status: 'completed' },
            { id: 's-4', title: 'Synthesized Summary Generation', status: 'completed' },
          ],
          createdAt: Date.now() - 3600000 * 12,
          completedAt: Date.now() - 3600000 * 11.9,
          result: 'Latest Google Gemini updates aur multimodal models ka jaiza mukammal ho gaya.',
        },
      ];
      saveAgentTasks(initialTasks);
      return initialTasks;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Could not read agent tasks', e);
    return [];
  }
}

export function saveAgentTasks(tasks: AgentTask[]): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(AGENT_TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
      console.warn('Could not save agent tasks', e);
    }
  }
}

export function addAgentTask(task: Omit<AgentTask, 'id' | 'createdAt'>): AgentTask {
  const current = getAgentTasks();
  const newTask: AgentTask = {
    ...task,
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  };
  const updated = [newTask, ...current];
  saveAgentTasks(updated);
  return newTask;
}

export function updateAgentTask(id: string, updates: Partial<AgentTask>): AgentTask | null {
  const current = getAgentTasks();
  let updatedTask: AgentTask | null = null;
  const updated = current.map(t => {
    if (t.id === id) {
      updatedTask = { ...t, ...updates };
      return updatedTask;
    }
    return t;
  });
  saveAgentTasks(updated);
  return updatedTask;
}

export function deleteAgentTask(id: string): void {
  const current = getAgentTasks();
  const filtered = current.filter(t => t.id !== id);
  saveAgentTasks(filtered);
}
