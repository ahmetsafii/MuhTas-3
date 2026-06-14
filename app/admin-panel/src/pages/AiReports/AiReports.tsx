import React, { useState, useEffect } from 'react';
import { BrainCircuit, CheckCircle, XCircle, ShieldCheck, Loader2, Volume2, Search, Target, AlertTriangle } from 'lucide-react';
import { api } from '../../api/apiClient';

interface AiEvent {
  id: number;
  sound_type: string;
  confidence_score: number;
  is_correct: number | boolean;
  user_suggested_label: string | null;
  created_at: string;
}

export const AiReports: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [events, setEvents] = useState<AiEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // 1. Fetch the stats (reusing your dashboard endpoint since it has ai_accuracy)
        const dashboardRes = await api.dashboard.getStats();
        if (dashboardRes.success) setStats(dashboardRes.data.ai_accuracy);
        else if (dashboardRes.ai_accuracy) setStats(dashboardRes.ai_accuracy);

        // 2. Fetch the list of rated events
        try {
          const eventsRes = await api.ai.getRatedEvents();
          if (eventsRes.success) setEvents(eventsRes.data);
          else if (Array.isArray(eventsRes)) setEvents(eventsRes);
        } catch (e) {
          console.warn("AI Events endpoint might not be created yet on backend.");
          // Fallback to empty array if endpoint doesn't exist yet
          setEvents([]); 
        }
      } catch (error) {
        console.error("Failed to fetch AI data", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const filteredEvents = events.filter(e => 
    e.sound_type.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (e.user_suggested_label && e.user_suggested_label.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-500" size={48} />
      </div>
    );
  }

  // Safe Math for Stats
  const totalRated = stats?.total_rated || 0;
  const totalCorrect = stats?.total_correct || 0;
  const accuracy = stats?.accuracy_percentage || 0;
  const falsePositives = totalRated - totalCorrect;

  return (
    <div className="space-y-6 p-8 max-w-7xl mx-auto relative">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BrainCircuit className="text-purple-400" /> AI Model Performance
          </h1>
          <p className="text-sm text-slate-400 mt-1">Review user feedback on sound classification</p>
        </div>
        
        {/* Privacy Badge */}
        <div className="flex items-center gap-2 px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-400">
          <ShieldCheck size={16} className="text-green-400" />
          <span>Audio playback disabled for user privacy</span>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Rated Events" value={totalRated} icon={<Volume2 size={20} className="text-blue-400" />} />
        <StatCard title="Model Accuracy" value={`${accuracy.toFixed(1)}%`} icon={<Target size={20} className="text-purple-400" />} />
        <StatCard title="Correct Predictions" value={totalCorrect} icon={<CheckCircle size={20} className="text-green-400" />} />
        <StatCard title="False Positives" value={falsePositives} icon={<AlertTriangle size={20} className="text-amber-400" />} />
      </div>

      {/* Table Controls */}
      <div className="flex justify-between items-center bg-[#131825] p-4 rounded-xl border border-slate-800 mt-6">
        <h3 className="font-semibold text-white">Recent Feedback Log</h3>
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input 
            type="text" 
            placeholder="Search sound types..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-purple-500 transition-colors"
          />
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-[#131825] border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900/50 border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
                <th className="p-4 font-medium">Event ID</th>
                <th className="p-4 font-medium">Predicted Sound</th>
                <th className="p-4 font-medium">Confidence</th>
                <th className="p-4 font-medium">User Rating</th>
                <th className="p-4 font-medium">Suggested Correction</th>
                <th className="p-4 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {filteredEvents.map((event) => {
                const isCorrect = !!event.is_correct;
                return (
                  <tr key={event.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4 font-mono text-slate-500">#{event.id}</td>
                    
                    <td className="p-4 font-medium text-slate-200 capitalize">
                      {event.sound_type.replace('_', ' ')}
                    </td>
                    
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-purple-500 rounded-full" 
                            style={{ width: `${event.confidence_score * 100}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-slate-400">{(event.confidence_score * 100).toFixed(0)}%</span>
                      </div>
                    </td>

                    <td className="p-4">
                      {isCorrect ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                          <CheckCircle size={12} /> Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                          <XCircle size={12} /> Incorrect
                        </span>
                      )}
                    </td>

                    <td className="p-4">
                      {!isCorrect && event.user_suggested_label ? (
                        <span className="text-amber-400 text-xs bg-amber-500/10 px-2 py-1 rounded border border-amber-500/20 capitalize">
                          {event.user_suggested_label.replace('_', ' ')}
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    <td className="p-4 text-right text-slate-400 text-xs">
                      {new Date(event.created_at).toLocaleString()}
                    </td>
                  </tr>
                );
              })}
              
              {filteredEvents.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-slate-500">
                    <BrainCircuit size={48} className="mx-auto mb-4 opacity-20" />
                    <p>No user feedback found for AI events yet.</p>
                    <p className="text-xs mt-2 opacity-60">(Ensure your backend has a GET /api/admin/ai-events route)</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

// --- Reusable Stat Card ---
const StatCard = ({ title, value, icon }: { title: string, value: string | number, icon: React.ReactNode }) => (
  <div className="bg-[#131825] border border-slate-800 rounded-xl p-5 flex flex-col justify-center h-28">
    <div className="flex justify-between items-start mb-2">
      <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">{title}</p>
      <div className="p-1.5 bg-slate-800/50 rounded-lg">{icon}</div>
    </div>
    <p className="text-2xl font-bold text-white">{value}</p>
  </div>
);