import React, { useState } from 'react';
import { X, Wand2, MessageSquare, Send, Link as LinkIcon, Loader2, User } from 'lucide-react';
import { generateAutomationTemplates } from '../services/geminiService';
import { AutomationConfig, AutomationStatus } from '../types';

interface AutomationBuilderProps {
  onClose: () => void;
  onSave: (config: AutomationConfig) => void;
}

export const AutomationBuilder: React.FC<AutomationBuilderProps> = ({ onClose, onSave }) => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  const [postUrl, setPostUrl] = useState('');
  const [postTopic, setPostTopic] = useState('');
  
  const [replies, setReplies] = useState<string[]>(['', '', '']);
  const [dms, setDms] = useState<string[]>(['', '', '']);

  const handleGenerateAI = async () => {
    if (!postTopic) return;
    setLoading(true);
    try {
      const result = await generateAutomationTemplates(postTopic);
      setReplies(result.replies);
      setDms(result.dms || ['', '', '']);
      setStep(2); // Move to review step automatically if successful
    } catch (e) {
      console.error(e);
      // alert("Failed to generate templates");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    const newAutomation: AutomationConfig = {
      id: crypto.randomUUID(),
      postUrl,
      postTopic,
      replyTemplates: replies.map((r, i) => ({ id: `tpl-r-${i}`, text: r })),
      dmTemplates: dms.map((d, i) => ({ id: `tpl-d-${i}`, text: d })),
      status: AutomationStatus.ACTIVE,
      createdAt: Date.now(),
      repliedCommentIds: [],
      stats: { repliesSent: 0, dmsSent: 0 }
    };
    onSave(newAutomation);
    onClose();
  };

  const insertPlaceholder = (
    type: 'reply' | 'dm',
    index: number,
    placeholder: string
  ) => {
    if (type === 'reply') {
      const newReplies = [...replies];
      newReplies[index] = newReplies[index] + placeholder;
      setReplies(newReplies);
    } else {
      const newDms = [...dms];
      newDms[index] = newDms[index] + placeholder;
      setDms(newDms);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">New Automation</h2>
            <p className="text-gray-500 text-sm">Automate replies and DMs for a specific post</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Post URL</label>
                <div className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent transition-all bg-white">
                  <LinkIcon size={18} className="text-gray-400" />
                  <input 
                    type="text" 
                    className="flex-1 outline-none text-sm bg-white text-gray-900 placeholder-gray-400"
                    placeholder="https://linkedin.com/posts/..." 
                    value={postUrl}
                    onChange={(e) => setPostUrl(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  What is the post about?
                  <span className="ml-2 font-normal text-gray-400">(Required for AI generation)</span>
                </label>
                <textarea 
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg h-32 resize-none outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm bg-white text-gray-900 placeholder-gray-400"
                  placeholder="e.g., A guide on how to use React hooks effectively, mentioning useEffect and useState..."
                  value={postTopic}
                  onChange={(e) => setPostTopic(e.target.value)}
                />
              </div>

              <div className="bg-blue-50 p-4 rounded-xl flex gap-3 items-start border border-blue-100">
                <Wand2 className="text-blue-600 shrink-0 mt-1" size={20} />
                <div>
                  <h4 className="font-semibold text-blue-900 text-sm">AI Power-Up</h4>
                  <p className="text-blue-700 text-xs mt-1">We'll use Gemini to generate 3 unique comment replies and 3 personalized DM templates based on your topic.</p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 flex items-center gap-2">
                <User size={16} />
                <span>Tip: Use <strong>{'{firstName}'}</strong> to automatically insert the user's first name.</span>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="text-blue-600" size={18} />
                    <h3 className="font-semibold text-gray-800">Reply Variations (Randomly Selected)</h3>
                  </div>
                </div>
                {replies.map((reply, idx) => (
                  <div key={idx} className="group relative">
                    <span className="absolute -left-8 top-3 text-xs font-bold text-gray-300">#{idx + 1}</span>
                    <div className="absolute right-2 top-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => insertPlaceholder('reply', idx, '{firstName}')}
                        className="text-xs bg-white border border-gray-200 px-2 py-1 rounded hover:bg-gray-50 text-gray-600"
                        title="Insert First Name"
                      >
                        + Name
                      </button>
                    </div>
                    <textarea 
                      value={reply}
                      onChange={(e) => {
                        const newReplies = [...replies];
                        newReplies[idx] = e.target.value;
                        setReplies(newReplies);
                      }}
                      className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all resize-none h-20 bg-white text-gray-900 placeholder-gray-400"
                      placeholder={`Reply template ${idx + 1}...`}
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Send className="text-purple-600" size={18} />
                    <h3 className="font-semibold text-gray-800">DM Variations (Randomly Selected)</h3>
                  </div>
                </div>
                {dms.map((dm, idx) => (
                  <div key={idx} className="group relative">
                    <span className="absolute -left-8 top-3 text-xs font-bold text-gray-300">#{idx + 1}</span>
                     <div className="absolute right-2 top-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => insertPlaceholder('dm', idx, '{firstName}')}
                        className="text-xs bg-white border border-gray-200 px-2 py-1 rounded hover:bg-gray-50 text-gray-600"
                        title="Insert First Name"
                      >
                        + Name
                      </button>
                    </div>
                    <textarea 
                      value={dm}
                      onChange={(e) => {
                         const newDms = [...dms];
                         newDms[idx] = e.target.value;
                         setDms(newDms);
                      }}
                      className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all resize-none h-24 bg-white text-gray-900 placeholder-gray-400"
                      placeholder={`DM template ${idx + 1}...`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-100 flex justify-end gap-3 bg-gray-50 rounded-b-2xl">
          {step === 1 ? (
            <>
              <button 
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleGenerateAI}
                disabled={!postTopic || loading}
                className="px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {loading ? <Loader2 className="animate-spin" size={16} /> : <Wand2 size={16} />}
                Generate with AI
              </button>
            </>
          ) : (
            <>
              <button 
                onClick={() => setStep(1)}
                className="px-5 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
              >
                Back
              </button>
              <button 
                onClick={handleSave}
                className="px-6 py-2.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-all shadow-lg shadow-green-600/20"
              >
                Launch Automation
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};