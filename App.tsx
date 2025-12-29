import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { AutomationBuilder } from './components/AutomationBuilder';
import { ActivityLog, AutomationConfig, UserProfile, AutomationStatus } from './types';
import { runAutomations, fetchUserProfile } from './services/linkedinService';
import { 
  Plus, 
  Play, 
  Pause, 
  Trash2, 
  MoreHorizontal, 
  MessageCircle, 
  Send, 
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Loader2,
  CheckCircle2,
  RefreshCw,
  X,
  Key,
  Lock,
  Zap,
  Power
} from 'lucide-react';

// Mock Initial Data
const INITIAL_AUTOMATIONS: AutomationConfig[] = [];
const INITIAL_LOGS: ActivityLog[] = [];

interface ConnectionModalProps {
  onClose: () => void;
  onConnect: (user: UserProfile) => void;
}

const ConnectionModal: React.FC<ConnectionModalProps> = ({ onClose, onConnect }) => {
  const [accessToken, setAccessToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      // Validate Token by fetching profile
      const userProfile = await fetchUserProfile(accessToken);
      onConnect(userProfile);
      onClose();
    } catch (err: any) {
      setError(err.message || "Invalid Access Token. Please check your scopes.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <ShieldCheck className="text-blue-700" size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Connect LinkedIn Account</h2>
              <p className="text-sm text-gray-500">Enter your OAuth Access Token</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        <div className="p-8 overflow-y-auto">
          <div className="mb-8 bg-blue-50 border border-blue-100 rounded-xl p-5">
             <h3 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
               <AlertCircle size={16} /> How to get a Token
             </h3>
             <p className="text-sm text-blue-800 mb-4">
               We use a secure proxy to connect from your browser.
             </p>
             <ol className="list-decimal list-inside space-y-2 text-sm text-blue-800/80">
                <li>Go to the <a href="https://www.linkedin.com/developers/tools/oauth/token-generator" target="_blank" rel="noreferrer" className="underline font-bold hover:text-blue-900">LinkedIn Token Generator</a>.</li>
                <li>Create an app if you haven't already.</li>
                <li>Ensure you have the <strong>Share on LinkedIn</strong> and <strong>Sign In with LinkedIn</strong> products added.</li>
                <li>Select permissions: <strong>openid</strong>, <strong>profile</strong>, <strong>w_member_social</strong>, <strong>email</strong>.</li>
                <li>If available, also select <strong>r_social_actions</strong> (required to read comments).</li>
                <li>Generate the token and paste it below.</li>
             </ol>
          </div>

          <form onSubmit={handleConnect} className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">OAuth 2.0 Access Token</label>
              <div className="relative">
                <Key className="absolute left-3 top-3 text-gray-400" size={18} />
                <input 
                  type="password" 
                  required
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all font-mono text-sm"
                  placeholder="AQWe..."
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                {error}
              </div>
            )}

            <div className="pt-2">
              <button 
                type="submit" 
                disabled={loading || !accessToken}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-xl shadow-lg shadow-blue-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : 'Verify & Connect'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  
  // Initialize state from localStorage if available
  const [automations, setAutomations] = useState<AutomationConfig[]>(() => {
    const saved = localStorage.getItem('link_automate_automations');
    try {
      return saved ? JSON.parse(saved) : INITIAL_AUTOMATIONS;
    } catch { return INITIAL_AUTOMATIONS; }
  });

  const [logs, setLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem('link_automate_logs');
    try {
      return saved ? JSON.parse(saved) : INITIAL_LOGS;
    } catch { return INITIAL_LOGS; }
  });
  
  const [isRunning, setIsRunning] = useState(false);
  const [autoPilot, setAutoPilot] = useState(false);
  const [lastChecked, setLastChecked] = useState<number | null>(null);
  
  const [user, setUser] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('linkedin_user_profile');
    try {
      return saved ? JSON.parse(saved) : {
        name: "",
        headline: "",
        avatarUrl: "",
        isConnected: false
      };
    } catch {
      return {
        name: "",
        headline: "",
        avatarUrl: "",
        isConnected: false
      };
    }
  });

  // Ref to hold the latest state for the interval closure
  const automationsRef = useRef(automations);
  const userRef = useRef(user);

  useEffect(() => {
    automationsRef.current = automations;
    userRef.current = user;
  }, [automations, user]);

  // Persistence Effects
  useEffect(() => {
    if (user.isConnected) {
      localStorage.setItem('linkedin_user_profile', JSON.stringify(user));
    } else {
      localStorage.removeItem('linkedin_user_profile');
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('link_automate_automations', JSON.stringify(automations));
  }, [automations]);

  useEffect(() => {
    localStorage.setItem('link_automate_logs', JSON.stringify(logs));
  }, [logs]);

  // Auto-Pilot Effect
  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (autoPilot && user.isConnected) {
      // Initial run
      handleRunAutomation();

      // Poll every 60 seconds
      interval = setInterval(async () => {
        if (!document.hidden) { // Only run if tab is visible/active (optional optimization)
          await handleRunAutomation();
        }
      }, 60 * 1000); 
    }

    return () => clearInterval(interval);
  }, [autoPilot, user.isConnected]);

  const handleSaveAutomation = (config: AutomationConfig) => {
    setAutomations([config, ...automations]);
  };

  const handleToggleStatus = (id: string) => {
    setAutomations(automations.map(a => 
      a.id === id 
        ? { ...a, status: a.status === AutomationStatus.ACTIVE ? AutomationStatus.PAUSED : AutomationStatus.ACTIVE }
        : a
    ));
  };

  const handleDelete = (id: string) => {
    setAutomations(automations.filter(a => a.id !== id));
  };

  const handleRunAutomation = async () => {
    const currentUser = userRef.current;
    const currentAutomations = automationsRef.current;

    if (!currentUser.isConnected || isRunning) return;
    
    setIsRunning(true);
    try {
      const { logs: newLogs, updatedAutomations } = await runAutomations(currentAutomations, currentUser);
      
      if (newLogs.length > 0) {
        setLogs(prev => [...newLogs, ...prev]);
        setAutomations(updatedAutomations);
      }
      setLastChecked(Date.now());
    } catch (e) {
      console.error("Automation cycle error:", e);
      // Don't alert on auto-pilot to avoid spamming the user
      if (!autoPilot) {
        alert("Check console for automation errors.");
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleConnectSuccess = (profile: UserProfile) => {
    setUser(profile);
    setActiveTab('dashboard'); 
  };

  const handleDisconnect = () => {
    setUser({
      name: "",
      headline: "",
      avatarUrl: "",
      isConnected: false
    });
    setAutoPilot(false);
    // Pause all automations on disconnect to be safe
    setAutomations(prev => prev.map(a => ({...a, status: AutomationStatus.PAUSED})));
  };

  return (
    <div className="min-h-screen bg-gray-50 flex font-sans text-gray-900">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 ml-64 p-8 max-w-7xl mx-auto w-full">
        {/* Top Header */}
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {activeTab === 'dashboard' ? 'Dashboard' : 
               activeTab === 'automations' ? 'Your Automations' : 
               activeTab === 'activity' ? 'Activity Log' : 'Settings'}
            </h1>
            <p className="text-gray-500 mt-1">Manage your LinkedIn engagement and automated workflows.</p>
          </div>
          
          <div className="flex items-center gap-4">
            {!user.isConnected ? (
              <button 
                onClick={() => setIsConnectModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium transition-all shadow-md shadow-blue-200 flex items-center gap-2"
              >
                <ExternalLink size={18} />
                Connect LinkedIn
              </button>
            ) : (
              <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-xl border border-gray-200 shadow-sm">
                 <div className="relative">
                    <img src={user.avatarUrl} alt="Avatar" className="w-8 h-8 rounded-full object-cover" />
                    <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
                 </div>
                 <div className="text-sm">
                   <p className="font-semibold text-gray-800">{user.name}</p>
                   <p className="text-xs text-gray-500">Connected</p>
                 </div>
              </div>
            )}
          </div>
        </header>

        {/* Content Area */}
        <div className="space-y-6">
          
          {/* Settings Tab */}
          {activeTab === 'settings' && (
             <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h3 className="text-lg font-bold mb-4">Account Settings</h3>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium">LinkedIn Connection</p>
                    <p className="text-sm text-gray-500">{user.isConnected ? 'Active & Synchronized' : 'Not Connected'}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {user.isConnected && (
                        <button 
                            onClick={handleDisconnect}
                            className="px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg border border-transparent hover:border-red-100 transition-all font-medium"
                        >
                            Disconnect
                        </button>
                    )}
                    <button 
                        onClick={() => setIsConnectModalOpen(true)}
                        className="text-blue-600 text-sm font-medium hover:underline"
                    >
                        {user.isConnected ? 'Reconfigure' : 'Connect Now'}
                    </button>
                  </div>
                </div>

                {/* Added Data Management for completeness */}
                <div className="mt-6 pt-6 border-t border-gray-100">
                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Data Management</h4>
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div>
                            <p className="font-medium text-sm">Local Data</p>
                            <p className="text-xs text-gray-500">Clear all automations and logs stored in browser</p>
                        </div>
                        <button 
                            onClick={() => {
                                if(confirm('Are you sure? This will delete all your automations and logs.')) {
                                    setAutomations([]);
                                    setLogs([]);
                                }
                            }}
                            className="text-gray-600 text-sm font-medium hover:text-gray-900"
                        >
                            Clear Data
                        </button>
                    </div>
                </div>
             </div>
          )}

          {activeTab === 'dashboard' && !user.isConnected && (
            <div className="text-center py-20 bg-white rounded-2xl border border-gray-200">
               <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6 text-blue-600">
                 <ShieldCheck size={40} />
               </div>
               <h2 className="text-2xl font-bold text-gray-900 mb-2">Connect to LinkedIn</h2>
               <p className="text-gray-500 max-w-md mx-auto mb-8">
                 To start automating your replies and DMs, you need to securely connect your LinkedIn account using your API keys.
               </p>
               <button 
                  onClick={() => setIsConnectModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-xl font-medium shadow-lg shadow-blue-200 transition-all inline-flex items-center gap-2"
                >
                  <ExternalLink size={20} />
                  Start Setup Guide
                </button>
            </div>
          )}

          {activeTab === 'dashboard' && user.isConnected && (
            <div className="space-y-6">
              {/* Stats Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                      <MessageCircle size={24} />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500 font-medium">Total Replies Sent</p>
                      <h3 className="text-2xl font-bold text-gray-900">
                        {automations.reduce((acc, curr) => acc + curr.stats.repliesSent, 0)}
                      </h3>
                    </div>
                  </div>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
                      <Send size={24} />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500 font-medium">Total DMs Sent</p>
                      <h3 className="text-2xl font-bold text-gray-900">
                        {automations.reduce((acc, curr) => acc + curr.stats.dmsSent, 0)}
                      </h3>
                    </div>
                  </div>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-green-50 text-green-600 rounded-xl">
                      <CheckCircle2 size={24} />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500 font-medium">Active Automations</p>
                      <h3 className="text-2xl font-bold text-gray-900">
                        {automations.filter(a => a.status === AutomationStatus.ACTIVE).length}
                      </h3>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Actions & Auto-Pilot */}
              <div className="flex gap-4">
                <button 
                  onClick={() => setIsBuilderOpen(true)}
                  className="flex-1 border-2 border-dashed border-gray-300 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-gray-500 hover:text-blue-600 hover:border-blue-400 hover:bg-blue-50 transition-all group cursor-pointer"
                >
                  <div className="p-3 bg-gray-100 rounded-full group-hover:bg-blue-100 transition-colors">
                    <Plus size={24} />
                  </div>
                  <span className="font-semibold">Create New Automation</span>
                </button>
                
                <div className="flex-1 bg-white rounded-2xl p-6 flex flex-col justify-between border border-gray-200 shadow-sm relative overflow-hidden">
                   <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                         <div className={`p-2 rounded-lg ${autoPilot ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                            <Zap size={24} className={autoPilot ? "fill-current" : ""} />
                         </div>
                         <div>
                            <h3 className="font-bold text-gray-900">Auto-Pilot Mode</h3>
                            <p className="text-xs text-gray-500">Check for comments every minute</p>
                         </div>
                      </div>
                      <button 
                        onClick={() => setAutoPilot(!autoPilot)}
                        className={`w-12 h-6 rounded-full transition-colors relative ${autoPilot ? 'bg-green-500' : 'bg-gray-300'}`}
                      >
                         <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${autoPilot ? 'left-7' : 'left-1'}`}></div>
                      </button>
                   </div>
                   
                   <div className="flex justify-between items-end">
                      <div className="text-xs text-gray-400">
                         {lastChecked ? `Last checked: ${new Date(lastChecked).toLocaleTimeString()}` : 'Not run yet'}
                      </div>
                      <div className="flex items-center gap-2">
                         {isRunning && <span className="text-xs text-blue-600 font-medium flex items-center gap-1"><Loader2 size={10} className="animate-spin"/> Checking...</span>}
                      </div>
                   </div>

                   {autoPilot && <div className="absolute bottom-0 left-0 right-0 h-1 bg-green-100">
                      <div className="h-full bg-green-500 animate-[loading_60s_linear_infinite]"></div>
                   </div>}
                </div>

                <button 
                  onClick={handleRunAutomation}
                  disabled={isRunning || automations.length === 0}
                  className="flex-1 bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 shadow-lg shadow-indigo-200 hover:shadow-xl transition-all disabled:opacity-70 disabled:cursor-not-allowed relative overflow-hidden"
                >
                  <div className={`p-3 bg-white/10 rounded-full ${isRunning ? 'animate-spin' : ''}`}>
                    <RefreshCw size={24} />
                  </div>
                  <div className="text-center">
                    <span className="font-semibold block">{isRunning ? 'Running...' : 'Run Once Now'}</span>
                    <span className="text-xs text-gray-300 font-light">Manual Trigger</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Automations List */}
          {(activeTab === 'automations' || activeTab === 'dashboard') && user.isConnected && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-xl text-gray-800">
                  {activeTab === 'dashboard' ? 'Recent Automations' : 'All Automations'}
                </h3>
              </div>
              
              {automations.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-gray-100">
                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-400">
                    <Zap size={32} />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900">No automations active</h3>
                  <p className="text-gray-500 mt-1">Create your first automation to start saving time.</p>
                </div>
              ) : (
                automations.map(auto => (
                  <div key={auto.id} className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all group">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            auto.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                          }`}>
                            {auto.status}
                          </span>
                          <span className="text-xs text-gray-400">Created {new Date(auto.createdAt).toLocaleDateString()}</span>
                        </div>
                        <h4 className="font-bold text-gray-900 mb-1 truncate max-w-lg">{auto.postTopic}</h4>
                        <a href={auto.postUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:underline flex items-center gap-1 mb-4">
                          {auto.postUrl || 'No URL provided'} <ExternalLink size={10} />
                        </a>
                        
                        <div className="flex gap-6 text-sm">
                          <div className="flex items-center gap-2 text-gray-600">
                            <MessageCircle size={16} className="text-blue-500" />
                            <span className="font-semibold">{auto.stats.repliesSent}</span> Replies
                          </div>
                          <div className="flex items-center gap-2 text-gray-600">
                            <Send size={16} className="text-purple-500" />
                            <span className="font-semibold">{auto.stats.dmsSent}</span> DMs
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => handleToggleStatus(auto.id)}
                          className={`p-2 rounded-lg transition-colors ${
                            auto.status === 'ACTIVE' 
                              ? 'bg-yellow-50 text-yellow-600 hover:bg-yellow-100' 
                              : 'bg-green-50 text-green-600 hover:bg-green-100'
                          }`}
                          title={auto.status === 'ACTIVE' ? "Pause" : "Resume"}
                        >
                          {auto.status === 'ACTIVE' ? <Pause size={18} /> : <Play size={18} />}
                        </button>
                        <button 
                          onClick={() => handleDelete(auto.id)}
                          className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Activity Log */}
          {(activeTab === 'activity' || activeTab === 'dashboard') && user.isConnected && logs.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-bold text-xl text-gray-800 mt-8">Recent Activity</h3>
              <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
                {logs.slice(0, 10).map(log => (
                  <div key={log.id} className="p-4 flex gap-4 hover:bg-gray-50 transition-colors">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      log.type === 'REPLY' ? 'bg-blue-100 text-blue-600' : 'bg-purple-100 text-purple-600'
                    }`}>
                      {log.type === 'REPLY' ? <MessageCircle size={18} /> : <Send size={18} />}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <p className="text-sm font-medium text-gray-900">
                          {log.type === 'REPLY' ? 'Replied to comment by' : 'Sent DM to'} 
                          <span className="font-bold ml-1">{log.targetUser}</span>
                        </p>
                        <span className="text-xs text-gray-400">{new Date(log.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2 italic">"{log.content}"</p>
                    </div>
                  </div>
                ))}
              </div>
              {activeTab === 'dashboard' && logs.length > 0 && (
                <button onClick={() => setActiveTab('activity')} className="w-full text-center text-sm text-gray-500 hover:text-blue-600 font-medium py-2">
                  View all activity
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {isBuilderOpen && (
        <AutomationBuilder 
          onClose={() => setIsBuilderOpen(false)} 
          onSave={handleSaveAutomation} 
        />
      )}
      
      {isConnectModalOpen && (
        <ConnectionModal 
          onClose={() => setIsConnectModalOpen(false)}
          onConnect={handleConnectSuccess}
        />
      )}
    </div>
  );
}