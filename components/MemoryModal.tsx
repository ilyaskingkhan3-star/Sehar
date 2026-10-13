import React, { useState, useEffect } from 'react';
import { 
  Brain, 
  Trash2, 
  Plus, 
  X, 
  Check, 
  ShieldCheck, 
  Sparkles,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { MemoryItem } from '../types';
import { 
  getStoredMemories, 
  addMemoryItem, 
  removeMemoryItem, 
  clearMemories, 
  isMemoryEnabled, 
  setMemoryEnabled 
} from '../services/memoryService';

interface MemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMemoryChanged?: () => void;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({
  isOpen,
  onClose,
  onMemoryChanged,
}) => {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMemories(getStoredMemories());
      setEnabled(isMemoryEnabled());
    }
  }, [isOpen]);

  const handleToggle = () => {
    const next = !enabled;
    setEnabled(next);
    setMemoryEnabled(next);
    onMemoryChanged?.();
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;
    const item = addMemoryItem(newKey.trim(), newValue.trim(), 'preference');
    setMemories([item, ...memories]);
    setNewKey('');
    setNewValue('');
    setShowAddForm(false);
    onMemoryChanged?.();
  };

  const handleDelete = (id: string) => {
    removeMemoryItem(id);
    setMemories(memories.filter(m => m.id !== id));
    onMemoryChanged?.();
  };

  const handleClearAll = () => {
    if (window.confirm('Kya aap waqai tamam mehfooz yaadein (memories) delete karna chahte hain?')) {
      clearMemories();
      setMemories([]);
      onMemoryChanged?.();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg rounded-3xl bg-[#070D1F] border border-[#00BFFF]/30 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#00BFFF]/15 border border-[#00BFFF]/30 flex items-center justify-center text-[#00E5FF]">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                URFI MEMORY SYSTEM
              </h3>
              <p className="text-[10px] text-[#9AA4B2] font-mono">
                Non-sensitive preferences & conversation context
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-slate-400 hover:text-white rounded-full hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="p-3 sm:p-4 bg-white/[0.02] border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-slate-200 font-semibold">Memory Status:</span>
            <button
              onClick={handleToggle}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold border transition-all ${
                enabled
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {enabled ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
              <span>{enabled ? 'ENABLED' : 'DISABLED'}</span>
            </button>
          </div>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00BFFF]/15 text-[#00E5FF] hover:bg-[#00BFFF]/25 border border-[#00BFFF]/30 text-xs font-mono font-bold transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Memory</span>
          </button>
        </div>

        {/* Add Memory Form */}
        {showAddForm && (
          <form onSubmit={handleAdd} className="p-4 bg-slate-900/80 border-b border-white/10 space-y-3">
            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] block mb-1">
                Preference Key / Topic
              </label>
              <input
                type="text"
                placeholder="e.g. Preferred Language, Coding Stack, Daily Routine"
                value={newKey}
                onChange={e => setNewKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none"
                autoFocus
              />
            </div>
            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] block mb-1">
                Preference Detail
              </label>
              <textarea
                placeholder="e.g. Always respond in friendly Roman Urdu with concise bullet points."
                value={newValue}
                onChange={e => setNewValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none h-20 resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl bg-[#00BFFF] text-slate-950 font-bold text-xs"
              >
                Save to Memory
              </button>
            </div>
          </form>
        )}

        {/* Memory List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 no-scrollbar">
          {memories.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <Sparkles className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs font-mono text-slate-400">
                Koi custom memory record nahi mila.
              </p>
              <p className="text-[10px] text-slate-500 max-w-xs mx-auto">
                Aap URFI ko apni aadat, kaam ya guftugu ke tarz ke mutabiq hidayat mehfooz karwa sakte hain.
              </p>
            </div>
          ) : (
            memories.map(item => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-[#00BFFF]/30 transition-all flex items-start justify-between gap-3 group"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-white truncate">
                      {item.key}
                    </span>
                    <span className="text-[9px] font-mono px-2 py-0.2 rounded-full bg-[#00BFFF]/10 text-[#00E5FF] border border-[#00BFFF]/20 uppercase">
                      {item.category || 'preference'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed font-sans">
                    {item.value}
                  </p>
                  <span className="text-[9px] font-mono text-slate-500 mt-1 block">
                    Updated {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                </div>

                <button
                  onClick={() => handleDelete(item.id)}
                  className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 transition-colors opacity-80 group-hover:opacity-100"
                  title="Delete Memory"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {memories.length > 0 && (
          <div className="p-3 border-t border-white/10 flex items-center justify-between bg-slate-950/80">
            <span className="text-[10px] font-mono text-slate-400">
              {memories.length} item(s) stored locally
            </span>
            <button
              onClick={handleClearAll}
              className="text-[10px] font-mono text-rose-400 hover:text-rose-300 font-bold"
            >
              Clear All Memory
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
