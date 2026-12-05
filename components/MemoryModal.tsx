import React, { useState, useEffect } from 'react';
import { Brain, X, Trash2, Plus } from 'lucide-react';
import { getMemories, saveMemories, clearMemories, MemoryItem } from '../services/memoryService';

interface MemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({ isOpen, onClose }) => {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [newMemory, setNewMemory] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMemories(getMemories());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.trim()) return;
    const updated: MemoryItem[] = [
      { id: `mem-${Date.now()}`, text: newMemory.trim(), createdAt: Date.now() },
      ...memories,
    ];
    setMemories(updated);
    saveMemories(updated);
    setNewMemory('');
  };

  const handleDelete = (id: string) => {
    const updated = memories.filter((m) => m.id !== id);
    setMemories(updated);
    saveMemories(updated);
  };

  const handleClearAll = () => {
    setMemories([]);
    clearMemories();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="w-full max-w-lg rounded-2xl bg-[#0B1020] border border-[#00BFFF]/30 p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-[#00E5FF]" />
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider">
              Preference Memory Vault
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            type="text"
            value={newMemory}
            onChange={(e) => setNewMemory(e.target.value)}
            placeholder="Add a preference or note for URFI to remember..."
            className="flex-1 px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-[#00E5FF] text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>

        <div className="max-h-60 overflow-y-auto space-y-2 no-scrollbar">
          {memories.length === 0 ? (
            <p className="text-center py-6 text-xs font-mono text-slate-500">
              No saved preference memories yet.
            </p>
          ) : (
            memories.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white/[0.03] border border-white/10"
              >
                <span className="text-xs text-slate-200">{item.text}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="p-1 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {memories.length > 0 && (
          <div className="flex justify-end pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={handleClearAll}
              className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-mono cursor-pointer"
            >
              Clear All Memories
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MemoryModal;
