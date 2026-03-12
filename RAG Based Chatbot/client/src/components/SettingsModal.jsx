import { X, Save, ChevronDown, Monitor, Shield, Volume2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';

export default function SettingsModal({ isOpen, onClose, onSave, currentSettings, status }) {
  const [model, setModel] = useState(currentSettings?.model || 'llama-3.1-8b-instant');
  const [systemPrompt, setSystemPrompt] = useState(currentSettings?.systemPrompt ?? '');
  const [voicePreference, setVoicePreference] = useState(currentSettings?.voicePreference || 'male');
  const [activeLayer, setActiveLayer] = useState('general');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);

  const models = [
    { id: 'llama-3.1-8b-instant', label: 'LLaMA 3.1 (8B)', badge: 'Performance', description: 'Fast, efficient inference for standard tasks' },
    { id: 'llama-3.3-70b-versatile', label: 'LLaMA 3.3 (70B)', badge: 'Capability', description: 'Advanced logic and complex reasoning' }
  ];

  useEffect(() => {
    if (isOpen && currentSettings) {
      setModel(currentSettings.model || 'llama-3.1-8b-instant');
      setSystemPrompt(currentSettings.systemPrompt ?? '');
      setVoicePreference(currentSettings.voicePreference || 'male');
    }
  }, [isOpen, currentSettings]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isModelDropdownOpen && !event.target.closest('#model-dropdown-container')) {
        setIsModelDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isModelDropdownOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave({ ...currentSettings, model, systemPrompt, voicePreference });
    onClose();
  };

  const layers = [
    { id: 'general', label: 'Engine', icon: <Monitor size={16} /> },
    { id: 'persona', label: 'Identity', icon: <Shield size={16} /> },
    { id: 'voice', label: 'Auditory', icon: <Volume2 size={16} /> },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/40 dark:bg-celestial-950/60 backdrop-blur-md"
        />
        
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-2xl bg-white dark:bg-slate-900 dark:backdrop-blur-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row h-[500px] max-h-[90vh] border border-rag-border dark:border-slate-800"
        >
          {/* Sidebar Tabs */}
          <div className="md:w-56 bg-gray-50/50 dark:bg-celestial-950/30 border-r border-rag-border dark:border-celestial-800/50 p-6 flex flex-col h-full">
            <div className="text-[10px] font-black text-rag-blue uppercase tracking-[0.2em] mb-8">System Core</div>
            <div className="space-y-1">
              {layers.map(layer => (
                <button
                  key={layer.id}
                  onClick={() => setActiveLayer(layer.id)}
                  className={clsx(
                    'w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all cursor-pointer relative',
                    activeLayer === layer.id 
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold' 
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  )}
                >
                  <span className="flex-shrink-0">{layer.icon}</span>
                  <span className="text-sm tracking-tight">{layer.label}</span>
                  {activeLayer === layer.id && (
                    <motion.div 
                      layoutId="active-nav-pill" 
                      className="absolute left-0 w-1 h-5 rounded-r-full bg-rag-blue dark:bg-primary-500" 
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 flex flex-col min-w-0">
            {/* Header Area */}
            <div className="flex items-center justify-between p-8 pb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">System Settings</h2>
              <div className="flex items-center gap-3">
                <div className={clsx(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider",
                  status === 'online' ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400" : "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400"
                )}>
                  <div className={clsx("w-1.5 h-1.5 rounded-full", status === 'online' ? "bg-emerald-500" : "bg-red-500")} />
                  {status === 'online' ? "Online" : "Offline"}
                </div>
                <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 transition-colors cursor-pointer"><X size={18} /></button>
              </div>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="flex flex-col flex-1 min-h-0">
              <div className="p-8 pt-4 overflow-y-auto space-y-8 flex-1 scrollbar-hide">
                {activeLayer === 'general' && (
                  <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                    <div className="space-y-3">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.1em]">Inference Model</label>
                      <div className="relative" id="model-dropdown-container">
                        <button
                          type="button"
                          onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-4 py-3 text-sm font-medium transition-all cursor-pointer shadow-sm hover:border-slate-300 dark:hover:border-slate-700 flex items-center justify-between group"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                            <span>{models.find(m => m.id === model)?.label}</span>
                          </div>
                          <ChevronDown className={clsx("h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-transform duration-300", isModelDropdownOpen && "rotate-180")} />
                        </button>

                        <AnimatePresence>
                          {isModelDropdownOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: 10, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 10, scale: 0.95 }}
                              className="absolute z-[250] left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-rag-border dark:border-primary-500/20 rounded-2xl shadow-premium p-2 overflow-hidden"
                              style={{ top: '100%' }}
                            >
                              {models.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    setModel(m.id);
                                    setIsModelDropdownOpen(false);
                                  }}
                                  className={clsx(
                                    "w-full text-left p-3 rounded-xl transition-all flex items-center justify-between group cursor-pointer",
                                    model === m.id ? "bg-slate-50 dark:bg-slate-800/50" : "hover:bg-slate-50 dark:hover:bg-slate-800/30 text-slate-500 dark:text-slate-400"
                                  )}
                                >
                                  <div className="flex flex-col">
                                    <span className={clsx("text-sm font-semibold", model === m.id ? "text-slate-900 dark:text-white" : "text-slate-700 dark:text-slate-300")}>
                                      {m.label}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-500 mt-0.5">
                                      {m.description}
                                    </span>
                                  </div>
                                  <div className={clsx(
                                    "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border",
                                    "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                  )}>
                                    {m.badge}
                                  </div>
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                      <p className="text-[11px] text-slate-500 italic">Select the AI model for this session.</p>
                    </div>
                  </motion.div>
                )}

                {activeLayer === 'persona' && (
                  <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                    <div className="space-y-3">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.1em]">Universal Instructions</label>
                      <textarea
                        value={systemPrompt}
                        onChange={(e) => setSystemPrompt(e.target.value)}
                        rows={5}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-xl p-4 text-sm leading-relaxed focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700 focus:border-slate-300 dark:focus:border-slate-700 outline-none resize-none shadow-sm placeholder:text-slate-400 transition-all"
                        placeholder="Define core assistant behavior..."
                      />
                      <p className="text-[11px] text-slate-500 italic">Define baseline behavioral parameters for the AI model.</p>
                    </div>
                  </motion.div>
                )}

                {activeLayer === 'voice' && (
                  <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                    <div className="space-y-4">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.1em]">Auditory Synthesis Profile</label>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { id: 'male', label: 'Professional Male', desc: 'Clear, balanced business resonance' },
                          { id: 'female', label: 'Professional Female', desc: 'Precise, professional articulation' }
                        ].map(v => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setVoicePreference(v.id)}
                            className={clsx(
                              'py-4 px-5 rounded-xl border text-left transition-all cursor-pointer',
                              voicePreference === v.id 
                                ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 shadow-sm' 
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                            )}
                          >
                            <div className="flex flex-col gap-1">
                              <span className={clsx("text-sm font-bold", voicePreference === v.id ? "text-slate-900 dark:text-white" : "text-slate-700 dark:text-slate-300")}>
                                {v.label}
                              </span>
                              <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-500">
                                {v.desc}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-500 italic">Select the preferred synthesized vocal frequency.</p>
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="p-8 pt-6 flex justify-end gap-3 bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-md border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                  type="submit"
                  className="px-8 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Save size={14} /> 
                  Apply Changes
                </motion.button>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
