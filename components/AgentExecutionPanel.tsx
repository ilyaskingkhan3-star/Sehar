import React from 'react';
import { 
  Bot, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Loader2, 
  X, 
  ShieldAlert, 
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { AgentPlan, ApprovalRequest } from '../types';

interface AgentExecutionPanelProps {
  plan: AgentPlan;
  onApproveAction?: (approval: ApprovalRequest) => void;
  onCancelAction?: (approval: ApprovalRequest) => void;
  onClose?: () => void;
}

export const AgentExecutionPanel: React.FC<AgentExecutionPanelProps> = ({
  plan,
  onApproveAction,
  onCancelAction,
  onClose,
}) => {
  const { goal, status, steps, currentStepIndex, approvalRequest, resultSummary } = plan;

  const totalSteps = steps.length || 1;
  const completedSteps = steps.filter(s => s.status === 'completed').length;
  const progressPercent = Math.round((completedSteps / totalSteps) * 100);

  const statusLabels: Record<string, { label: string; color: string; badge: string }> = {
    idle: { label: 'IDLE', color: 'text-slate-400', badge: 'bg-slate-500/10 border-slate-500/20' },
    thinking: { label: 'THINKING', color: 'text-cyan-400', badge: 'bg-cyan-500/10 border-cyan-500/30' },
    planning: { label: 'PLANNING', color: 'text-amber-400', badge: 'bg-amber-500/10 border-amber-500/30' },
    executing: { label: 'EXECUTING', color: 'text-[#00E5FF]', badge: 'bg-[#00E5FF]/10 border-[#00E5FF]/40' },
    waiting_approval: { label: 'WAITING APPROVAL', color: 'text-rose-400', badge: 'bg-rose-500/15 border-rose-500/40' },
    completed: { label: 'COMPLETED', color: 'text-emerald-400', badge: 'bg-emerald-500/10 border-emerald-500/30' },
    failed: { label: 'FAILED', color: 'text-red-400', badge: 'bg-red-500/10 border-red-500/30' },
  };

  const currentStatusInfo = statusLabels[status] || statusLabels.executing;

  return (
    <div className="w-full my-3 p-3.5 sm:p-4 rounded-2xl bg-[#070D1F]/90 backdrop-blur-xl border border-[#00BFFF]/30 shadow-2xl relative overflow-hidden transition-all duration-300">
      {/* Background ambient light */}
      <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#00BFFF]/10 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] flex items-center justify-center text-slate-950 font-bold shadow-[0_0_12px_rgba(0,191,255,0.4)]">
            <Bot className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-mono font-bold text-white tracking-wider uppercase">
                URFI AGENT
              </h4>
              <span className={`text-[8.5px] font-mono px-2 py-0.5 rounded-full border uppercase font-bold tracking-widest ${currentStatusInfo.badge} ${currentStatusInfo.color}`}>
                {currentStatusInfo.label}
              </span>
            </div>
          </div>
        </div>

        {onClose && (
          <button 
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Goal */}
      <div className="mb-3 px-1">
        <div className="text-[10px] uppercase font-mono text-[#9AA4B2] tracking-wider mb-0.5">
          Current Goal:
        </div>
        <p className="text-xs text-slate-100 font-sans font-medium line-clamp-2">
          “{goal}”
        </p>
      </div>

      {/* Visual Status Pipeline: THINKING → PLANNING → EXECUTING → COMPLETED */}
      <div className="flex items-center justify-between gap-1 px-1 py-1.5 mb-3 bg-white/[0.02] rounded-xl border border-white/5 text-[9px] font-mono">
        {['THINKING', 'PLANNING', 'EXECUTING', 'COMPLETED'].map((stepName, idx) => {
          const isActive = 
            (stepName === 'THINKING' && (status === 'thinking' || status === 'planning' || status === 'executing' || status === 'completed')) ||
            (stepName === 'PLANNING' && (status === 'planning' || status === 'executing' || status === 'completed')) ||
            (stepName === 'EXECUTING' && (status === 'executing' || status === 'completed')) ||
            (stepName === 'COMPLETED' && status === 'completed');

          const isCurrent = 
            (stepName === 'THINKING' && status === 'thinking') ||
            (stepName === 'PLANNING' && status === 'planning') ||
            (stepName === 'EXECUTING' && (status === 'executing' || status === 'waiting_approval')) ||
            (stepName === 'COMPLETED' && status === 'completed');

          return (
            <React.Fragment key={stepName}>
              <div className={`flex items-center gap-1 font-bold ${isActive ? 'text-[#00E5FF]' : 'text-slate-600'}`}>
                {isCurrent && status !== 'completed' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-ping" />
                )}
                <span>{stepName}</span>
              </div>
              {idx < 3 && <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step Breakdown */}
      <div className="space-y-1.5 mb-3">
        {steps.map((step, idx) => {
          let icon = <Clock className="w-3.5 h-3.5 text-slate-500" />;
          let textColor = 'text-slate-400';
          let borderClass = 'border-white/5 bg-slate-950/40';

          if (step.status === 'completed') {
            icon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
            textColor = 'text-slate-200';
            borderClass = 'border-emerald-500/20 bg-emerald-950/10';
          } else if (step.status === 'running') {
            icon = <Loader2 className="w-3.5 h-3.5 text-[#00E5FF] animate-spin shrink-0" />;
            textColor = 'text-white font-semibold';
            borderClass = 'border-[#00E5FF]/40 bg-[#00E5FF]/10 shadow-[0_0_12px_rgba(0,229,255,0.15)]';
          } else if (step.status === 'waiting_approval') {
            icon = <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 animate-bounce" />;
            textColor = 'text-rose-200 font-semibold';
            borderClass = 'border-rose-500/40 bg-rose-950/20';
          }

          return (
            <div 
              key={step.id || idx}
              className={`flex items-center justify-between p-2 rounded-xl border text-xs transition-all ${borderClass}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {icon}
                <span className={`text-[11px] font-sans truncate ${textColor}`}>
                  {step.title}
                </span>
              </div>
              <span className="text-[9px] font-mono text-slate-400 shrink-0 ml-2">
                {step.status === 'completed' ? '✓ done' : step.status === 'running' ? '● in progress' : step.status === 'waiting_approval' ? 'waiting' : 'pending'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-950/70 rounded-full h-1.5 overflow-hidden mb-2.5 border border-white/5">
        <div 
          className="h-full bg-gradient-to-r from-[#00BFFF] to-[#00E5FF] transition-all duration-500 shadow-[0_0_8px_#00E5FF]"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Sensitive Action Approval Dialog */}
      {status === 'waiting_approval' && approvalRequest && (
        <div className="mt-3 p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 space-y-2.5 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-rose-300 font-mono text-xs font-bold">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>CONFIRMATION REQUIRED</span>
          </div>
          <p className="text-[11px] text-rose-100 font-sans leading-relaxed">
            {approvalRequest.description}
          </p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={() => onCancelAction?.(approvalRequest)}
              className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-white/10 text-slate-300 hover:bg-white/15 transition-all"
            >
              CANCEL
            </button>
            <button
              onClick={() => onApproveAction?.(approvalRequest)}
              className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.4)] hover:bg-rose-400 transition-all active:scale-95"
            >
              APPROVE & PROCEED
            </button>
          </div>
        </div>
      )}

      {/* Completion Summary */}
      {status === 'completed' && (
        <div className="flex items-center gap-2 p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Task completed successfully.</span>
        </div>
      )}
    </div>
  );
};
