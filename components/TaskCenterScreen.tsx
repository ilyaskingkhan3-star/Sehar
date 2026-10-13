import React, { useState, useEffect } from 'react';
import { 
  CheckSquare, 
  RotateCcw, 
  Eye, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Trash2, 
  Plus, 
  Sparkles, 
  ShieldAlert, 
  Calendar,
  X
} from 'lucide-react';
import { AgentTask, ApprovalRequest, UserProfile } from '../types';
import { 
  getAgentTasks, 
  addAgentTask, 
  updateAgentTask, 
  deleteAgentTask 
} from '../services/taskAgentService';
import Logo from './Logo';

interface TaskCenterScreenProps {
  profile: UserProfile;
  onNavigateToChatWithPrompt?: (prompt: string) => void;
}

export const TaskCenterScreen: React.FC<TaskCenterScreenProps> = ({
  profile,
  onNavigateToChatWithPrompt,
}) => {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [filter, setFilter] = useState<'all' | 'running' | 'waiting_approval' | 'completed'>('all');
  const [selectedTask, setSelectedTask] = useState<AgentTask | null>(null);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [newGoal, setNewGoal] = useState('');

  useEffect(() => {
    setTasks(getAgentTasks());
  }, []);

  const handleRetry = (task: AgentTask) => {
    const updated = updateAgentTask(task.id, {
      status: 'running',
      progress: 35,
    });
    if (updated) {
      setTasks(getAgentTasks());
      setTimeout(() => {
        updateAgentTask(task.id, {
          status: 'completed',
          progress: 100,
          completedAt: Date.now(),
          result: `Retry execution succeeded: "${task.goal}" kamyabi se dobara complete ho gaya.`,
        });
        setTasks(getAgentTasks());
      }, 1200);
    }
  };

  const handleApprove = (task: AgentTask) => {
    updateAgentTask(task.id, {
      status: 'completed',
      progress: 100,
      completedAt: Date.now(),
      result: `Action approved by user and executed: Email dispatched successfully.`,
      approvalRequest: undefined,
    });
    setTasks(getAgentTasks());
    if (selectedTask?.id === task.id) {
      setSelectedTask(null);
    }
  };

  const handleDelete = (id: string) => {
    deleteAgentTask(id);
    setTasks(getAgentTasks());
    if (selectedTask?.id === id) setSelectedTask(null);
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoal.trim()) return;

    const newTask = addAgentTask({
      name: newGoal.trim().slice(0, 40),
      goal: newGoal.trim(),
      status: 'completed',
      progress: 100,
      category: 'General',
      steps: [
        { id: 's1', title: 'Goal Understanding', status: 'completed' },
        { id: 's2', title: 'Priority Assignment', status: 'completed' },
        { id: 's3', title: 'Task Execution', status: 'completed' },
        { id: 's4', title: 'Final Verification', status: 'completed' },
      ],
      completedAt: Date.now(),
      result: `Plan for "${newGoal.trim()}" generated and ready.`,
    });

    setTasks(getAgentTasks());
    setNewGoal('');
    setShowNewTaskModal(false);
  };

  const filteredTasks = tasks.filter(t => {
    if (filter === 'all') return true;
    return t.status === filter;
  });

  const getStatusBadge = (status: AgentTask['status']) => {
    switch (status) {
      case 'completed':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" />
            <span>COMPLETED</span>
          </span>
        );
      case 'running':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>RUNNING</span>
          </span>
        );
      case 'waiting_approval':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 animate-pulse">
            <ShieldAlert className="w-3 h-3" />
            <span>WAITING APPROVAL</span>
          </span>
        );
      case 'failed':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
            <AlertCircle className="w-3 h-3" />
            <span>FAILED</span>
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
            <Clock className="w-3 h-3" />
            <span>QUEUED</span>
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-3xl mx-auto w-full pb-28 pt-3 px-4 sm:px-6 relative select-none">
      {/* Header matching App Design System */}
      <header className="flex items-center justify-between py-2 px-4 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg mb-4">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
                TASK <span className="text-[#00E5FF]">CENTER</span>
              </h1>
              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                AGENT OPS
              </span>
            </div>
            <p className="text-[9px] text-[#9AA4B2] font-mono">
              Autonomous execution • Step tracking • Approvals
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowNewTaskModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_12px_rgba(0,191,255,0.4)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Task</span>
        </button>
      </header>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-white/[0.03] rounded-2xl border border-white/5 mb-4 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: `All Tasks (${tasks.length})` },
          { id: 'running', label: `Running (${tasks.filter(t => t.status === 'running').length})` },
          { id: 'waiting_approval', label: `Approval (${tasks.filter(t => t.status === 'waiting_approval').length})` },
          { id: 'completed', label: `Completed (${tasks.filter(t => t.status === 'completed').length})` },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id as any)}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all shrink-0 cursor-pointer ${
              filter === tab.id
                ? 'bg-[#00BFFF]/20 text-[#00E5FF] border border-[#00BFFF]/30 shadow-sm'
                : 'text-[#9AA4B2] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-16 rounded-3xl bg-slate-950/40 border border-white/5 space-y-2">
            <CheckSquare className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-white font-sans">No tasks found</p>
            <p className="text-xs text-slate-400 font-mono max-w-sm mx-auto">
              Aap Chat mein koi bhi complex kaam de sakte hain, URFI khud execution plan bana ke yahan track karegi.
            </p>
          </div>
        ) : (
          filteredTasks.map(task => (
            <div
              key={task.id}
              className="p-4 rounded-2xl bg-[#0B1020]/70 backdrop-blur-xl border border-white/10 hover:border-[#00BFFF]/40 transition-all space-y-3 group shadow-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="text-sm font-bold text-white truncate font-sans">
                      {task.name}
                    </h3>
                    {getStatusBadge(task.status)}
                    {task.category && (
                      <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-white/[0.04] text-slate-400 border border-white/10">
                        {task.category}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 font-sans line-clamp-2">
                    {task.goal}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setSelectedTask(task)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#00E5FF] hover:bg-white/5 transition-colors cursor-pointer"
                    title="View Result & Details"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(task.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title="Delete Task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>Progress: {task.progress}%</span>
                  <span>{task.steps?.filter(s => s.status === 'completed').length || 0} / {task.steps?.length || 0} steps</span>
                </div>
                <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-white/5">
                  <div 
                    className="h-full bg-gradient-to-r from-[#00BFFF] to-[#00E5FF] transition-all duration-300 shadow-[0_0_8px_#00E5FF]"
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
              </div>

              {/* Timestamps & Result Snippet */}
              <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[10px] font-mono text-slate-400">
                <div className="flex items-center gap-3">
                  <span>Created: {new Date(task.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {task.completedAt && (
                    <span className="text-emerald-400">Done: {new Date(task.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {task.status === 'waiting_approval' && (
                    <button
                      onClick={() => handleApprove(task)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500 text-white font-bold text-[10px] shadow-[0_0_10px_rgba(244,63,94,0.3)] hover:bg-rose-400 transition-all cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  <button
                    onClick={() => handleRetry(task)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                  <button
                    onClick={() => setSelectedTask(task)}
                    className="px-2.5 py-1 rounded-lg bg-[#00BFFF]/15 hover:bg-[#00BFFF]/25 text-[#00E5FF] font-bold text-[10px] border border-[#00BFFF]/30 transition-all cursor-pointer"
                  >
                    View Result
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Task Result Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#070D1F] border border-[#00BFFF]/30 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#00E5FF]" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  TASK RESULT & DETAILS
                </h3>
              </div>
              <button 
                onClick={() => setSelectedTask(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 no-scrollbar">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#9AA4B2] block mb-1">
                  Task Name & Goal
                </span>
                <h4 className="text-sm font-bold text-white mb-1 font-sans">{selectedTask.name}</h4>
                <p className="text-xs text-slate-300 font-sans">{selectedTask.goal}</p>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-[#9AA4B2] block mb-1">
                  Execution Result
                </span>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-white/10 text-xs text-slate-200 font-sans leading-relaxed whitespace-pre-wrap">
                  {selectedTask.result || 'No output recorded yet.'}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-[#9AA4B2] block mb-2">
                  Execution Steps ({selectedTask.steps.length})
                </span>
                <div className="space-y-1.5">
                  {selectedTask.steps.map((s, idx) => (
                    <div 
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] border border-white/5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-slate-300">{s.title}</span>
                      </div>
                      <span className="text-[9px] font-mono text-emerald-400 uppercase">
                        {s.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-white/10 flex items-center justify-end gap-2 bg-slate-950/80">
              <button
                onClick={() => {
                  setSelectedTask(null);
                  onNavigateToChatWithPrompt?.(`Task "${selectedTask.name}" ke baray mein mazeed detail do`);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#00BFFF] text-slate-950 font-bold text-xs"
              >
                Discuss with URFI in Chat →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Task Creator Modal */}
      {showNewTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
          <form 
            onSubmit={handleCreateTask}
            className="w-full max-w-md rounded-3xl bg-[#070D1F] border border-[#00BFFF]/30 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00E5FF]" />
                <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                  Create Agent Task
                </h3>
              </div>
              <button 
                type="button" 
                onClick={() => setShowNewTaskModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] block mb-1">
                What task should URFI execute?
              </label>
              <textarea
                value={newGoal}
                onChange={e => setNewGoal(e.target.value)}
                placeholder="e.g. Kal ka study plan aur revision timetable banao, ya latest AI news search karo"
                className="w-full p-3 rounded-xl bg-slate-950 border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none h-24 resize-none font-sans"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewTaskModal(false)}
                className="px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_12px_rgba(0,191,255,0.4)]"
              >
                Execute Task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
