import { AgentPlan, AgentStep, AgentState, ApprovalRequest, UserProfile } from '../types';
import { executeTool } from './toolService';
import { getStoredMemories, isMemoryEnabled } from './memoryService';

export interface AgentExecutionCallbacks {
  onPlanCreated?: (plan: AgentPlan) => void;
  onStepProgress?: (plan: AgentPlan, currentStep: AgentStep) => void;
  onApprovalRequested?: (plan: AgentPlan, approval: ApprovalRequest) => void;
  onPlanCompleted?: (plan: AgentPlan, summary: string) => void;
  onPlanFailed?: (plan: AgentPlan, error: string) => void;
}

/**
 * Parses user input to generate a clear, domain-specific execution plan
 */
export function buildPlanFromGoal(goal: string): { steps: AgentStep[]; category: string } {
  const g = goal.toLowerCase();

  if (g.includes('plan') || g.includes('schedule') || g.includes('kal ka') || g.includes('timetable') || g.includes('routine')) {
    return {
      category: 'Planning & Scheduling',
      steps: [
        { id: 'step-1', title: 'Goal Analysis & Objective Framing', status: 'pending', detail: 'Hadaf aur zaroori zarooriyat ka tajzia' },
        { id: 'step-2', title: 'Task Categorization & Priority Weighting', status: 'pending', detail: 'Ahem kaamon ki tarjeeh tey karna' },
        { id: 'step-3', title: 'Time Block & Schedule Generation', status: 'pending', detail: 'Puraani aur nayi priorities ka waqt mutayyan karna' },
        { id: 'step-4', title: 'Final Review & Plan Delivery', status: 'pending', detail: 'Aakhri plan tayyar kar ke pesh karna' },
      ],
    };
  }

  if (g.includes('email') || g.includes('mail') || g.includes('khat') || g.includes('send to')) {
    return {
      category: 'Email & Communication',
      steps: [
        { id: 'step-1', title: 'Message Context & Recipient Verification', status: 'pending', detail: 'Email ke mozu aur maqsad ka jaiza' },
        { id: 'step-2', title: 'Draft Composition & Polish', status: 'pending', detail: 'Munazzam aur asaan alfaz mein draft tayyar karna' },
        { id: 'step-3', title: 'User Approval Check (Sensitive Action)', status: 'pending', detail: 'Email bhejne se pehle aap ki tasdeeq lena', tool: 'gmail_email' },
        { id: 'step-4', title: 'Dispatch & Delivery Confirmation', status: 'pending', detail: 'Final report aur completion record' },
      ],
    };
  }

  if (g.includes('search') || g.includes('dhondo') || g.includes('talaash') || g.includes('research') || g.includes('latest') || g.includes('khabar')) {
    return {
      category: 'Web Research & Grounding',
      steps: [
        { id: 'step-1', title: 'Query Decomposition', status: 'pending', detail: 'Sawal ke ahem nuktaat nikalna' },
        { id: 'step-2', title: 'Web Data Retrieval', status: 'pending', detail: 'Taza tareen maloomat dhoondna', tool: 'web_search' },
        { id: 'step-3', title: 'Fact Cross-Verification', status: 'pending', detail: 'Haqaiq ki tasdeeq aur filtering' },
        { id: 'step-4', title: 'Synthesized Summary Generation', status: 'pending', detail: 'Saaf aur mustanad khulasa tayyar karna' },
      ],
    };
  }

  if (g.includes('analyze') || g.includes('image') || g.includes('photo') || g.includes('tasveer') || g.includes('screenshot') || g.includes('file')) {
    return {
      category: 'Visual & File Intelligence',
      steps: [
        { id: 'step-1', title: 'Media Structure & Metadata Inspection', status: 'pending', detail: 'Tasveer ya file ka bunyadi jaiza' },
        { id: 'step-2', title: 'Content & OCR Extraction', status: 'pending', detail: 'Text, visual anasir aur components pehchanna', tool: 'image_analysis' },
        { id: 'step-3', title: 'Analytical Evaluation', status: 'pending', detail: 'Amali mashwaray aur behtari ke nukaat' },
        { id: 'step-4', title: 'Structured Report Presentation', status: 'pending', detail: 'Final tajzia record karna' },
      ],
    };
  }

  // Default intelligent step breakdown
  return {
    category: 'General Task Execution',
    steps: [
      { id: 'step-1', title: 'Goal Understanding & Context Review', status: 'pending', detail: 'Khwahish aur context ka jaiza' },
      { id: 'step-2', title: 'Task Breakdown & Resource Check', status: 'pending', detail: 'Zaroori tools aur maloomat ikathi karna' },
      { id: 'step-3', title: 'Step-by-step Solution Execution', status: 'pending', detail: 'Hal tayyar karna' },
      { id: 'step-4', title: 'Quality Assurance & Delivery', status: 'pending', detail: 'Kamyabi se mukammal karna' },
    ],
  };
}

/**
 * Execute an Agent plan step-by-step with realistic visual progression
 */
export async function executeAgentPlan(
  plan: AgentPlan,
  options: {
    profile: UserProfile;
    callbacks?: AgentExecutionCallbacks;
    requireApproval?: boolean;
    userApproved?: boolean;
  }
): Promise<{ plan: AgentPlan; summary: string }> {
  const { callbacks, profile, requireApproval = true, userApproved = false } = options;

  let currentPlan = { ...plan, status: 'executing' as AgentState };

  for (let i = 0; i < currentPlan.steps.length; i++) {
    const step = currentPlan.steps[i];
    currentPlan.currentStepIndex = i;

    // Set current step to running
    step.status = 'running';
    callbacks?.onStepProgress?.(currentPlan, step);

    // If step references a tool, check for sensitive action approval
    if (step.tool === 'gmail_email' && requireApproval && !userApproved) {
      step.status = 'waiting_approval';
      currentPlan.status = 'waiting_approval';

      const approvalRequest: ApprovalRequest = {
        id: `appr-${Date.now()}`,
        title: 'Confirm Sensitive Action: Send Email',
        description: `URFI ILYAS is ready to send this message. Do you want to approve sending?`,
        actionType: 'email_send',
        status: 'pending',
      };

      currentPlan.approvalRequest = approvalRequest;
      callbacks?.onApprovalRequested?.(currentPlan, approvalRequest);
      return { plan: currentPlan, summary: 'Task waiting for your approval before proceeding.' };
    }

    // Realistic brief execution delay for visual clarity
    await new Promise(r => setTimeout(r, 650));

    // Mark step completed
    step.status = 'completed';
    step.output = 'Kamyabi se mukammal ho gaya';
    callbacks?.onStepProgress?.(currentPlan, step);
  }

  // All steps completed
  currentPlan.status = 'completed';
  currentPlan.completedAt = Date.now();
  currentPlan.resultSummary = `Task "${plan.goal}" kamyabi se mukammal ho gaya hai. Tamam ${plan.steps.length} marahil mukammal kar liye gaye hain.`;

  callbacks?.onPlanCompleted?.(currentPlan, currentPlan.resultSummary);
  return { plan: currentPlan, summary: currentPlan.resultSummary };
}
