import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, KeyRound, Search, AlertCircle, Trash2, Loader2, User as UserIcon } from 'lucide-react';
import { api } from '../../api/apiClient';

// --- Updated Types based on your Database ---
interface User {
  id: number | string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  is_premium: boolean | number; // sometimes MySQL booleans come back as 1 or 0
}

interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  adminId: string;
  details: string;
}

// --- Local Mock Audit Logs (Until you build a backend for logs) ---
const MOCK_AUDIT: AuditLog[] = [
  { id: 'aud_1', timestamp: new Date().toISOString(), action: 'System', adminId: 'System', details: 'User table initialized' }
];

// --- Helper to mask emails on the fly (e.g. john.doe@gmail.com -> jo...oe@gmail.com) ---
const maskEmail = (email: string) => {
  if (!email || !email.includes('@')) return email;
  const [name, domain] = email.split('@');
  if (name.length <= 2) return `${name}***@${domain}`;
  return `${name.substring(0, 2)}***${name.substring(name.length - 1)}@${domain}`;
};

export const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [revealedIds, setRevealedIds] = useState<Set<string | number>>(new Set());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(MOCK_AUDIT);
  const [searchTerm, setSearchTerm] = useState('');

  // --- Fetch Data on Mount ---
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await api.users.getAll();
        // Handle both { success: true, data: [...] } or just [...]
        if (response.success && Array.isArray(response.data)) {
          setUsers(response.data);
        } else if (Array.isArray(response)) {
          setUsers(response);
        }
      } catch (error) {
        console.error("Failed to fetch users", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  const addLog = (action: string, details: string) => {
    const log: AuditLog = {
      id: `aud_${Date.now()}`,
      timestamp: new Date().toISOString(),
      action,
      adminId: 'CurrentAdmin',
      details
    };
    setAuditLogs([log, ...auditLogs]);
  };

  const toggleReveal = (id: string | number) => {
    const newRevealed = new Set(revealedIds);
    if (newRevealed.has(id)) {
      newRevealed.delete(id);
    } else {
      newRevealed.add(id);
      addLog('Reveal Email', `Revealed email for user ID: ${id}`);
    }
    setRevealedIds(newRevealed);
  };

  const handleDelete = (id: string | number) => {
    if (!window.confirm("WARNING: This will permanently delete the user and all associated data. Continue?")) return;
    // In the future, you will call api.users.delete(id) here!
    setUsers(users.filter(u => u.id !== id));
    addLog('Delete User', `Permanently deleted user ID: ${id}`);
  };

  const handleResetPassword = (id: string | number) => {
    if(window.confirm(`Send password reset email to user ID: ${id}?`)) {
       addLog('Pass Reset Req', `Initiated password reset for user ID: ${id}`);
       alert(`Password reset email sent (Mock)`);
    }
  };

  const filteredUsers = users.filter(u => {
    const searchLower = searchTerm.toLowerCase();
    const nameMatch = u.full_name?.toLowerCase().includes(searchLower);
    const emailMatch = u.email.toLowerCase().includes(searchLower);
    const idMatch = String(u.id).includes(searchLower);
    return nameMatch || emailMatch || idMatch;
  });

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-500" size={48} />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">User Management</h1>
          <p className="text-sm text-slate-400 mt-1">Manage platform access and security</p>
        </div>
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input 
            type="text" 
            placeholder="Search name, email, or ID..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#131825] border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Table Area */}
      <div className="bg-[#131825] border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900/50 border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
                <th className="p-4 font-medium">User</th>
                <th className="p-4 font-medium">Email Address</th>
                <th className="p-4 font-medium">Tier</th>
                <th className="p-4 font-medium">Joined Date</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-slate-800/30 transition-colors">
                  
                  {/* Avatar & Name */}
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700">
                        {user.avatar_url ? (
                          <img src={user.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon size={16} className="text-slate-400" />
                        )}
                      </div>
                      <div>
                        <p className="text-white font-medium">{user.full_name || 'Unknown User'}</p>
                        <p className="text-[10px] text-slate-500 font-mono">ID: {user.id}</p>
                      </div>
                    </div>
                  </td>

                  {/* Masked/Revealed Email */}
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <span className={revealedIds.has(user.id) ? 'text-white' : 'text-slate-400 font-mono'}>
                        {revealedIds.has(user.id) ? user.email : maskEmail(user.email)}
                      </span>
                      <button 
                        onClick={() => toggleReveal(user.id)}
                        className="p-1 hover:bg-slate-800 rounded text-slate-500 hover:text-blue-400 transition-colors"
                        title={revealedIds.has(user.id) ? "Hide" : "Reveal (Logs Action)"}
                      >
                        {revealedIds.has(user.id) ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </td>

                  {/* Premium Badge */}
                  <td className="p-4">
                    {user.is_premium ? (
                      <span className="px-2 py-1 rounded-full text-[10px] uppercase tracking-wider font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                        Premium
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-full text-[10px] uppercase tracking-wider font-bold bg-slate-800 text-slate-400 border border-slate-700">
                        Standard
                      </span>
                    )}
                  </td>

                  {/* Created At */}
                  <td className="p-4 text-slate-400">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>

                  {/* Actions */}
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => handleResetPassword(user.id)}
                        className="p-2 bg-slate-800/50 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors border border-slate-700"
                        title="Request Password Change"
                      >
                        <KeyRound size={16} />
                      </button>
                      
                      <button 
                        onClick={() => handleDelete(user.id)}
                        className="p-2 bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-900/50 rounded-lg transition-colors"
                        title="Delete User"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    No users found matching "{searchTerm}"
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-[#131825] border border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 text-white mb-4">
          <AlertCircle size={16} className="text-blue-400" />
          <h3 className="font-semibold text-sm">Recent Privacy Audit Logs</h3>
        </div>
        <div className="space-y-3">
          {auditLogs.slice(0, 5).map(log => (
            <div key={log.id} className="text-xs flex justify-between items-center border-b border-slate-800/50 pb-2 last:border-0 last:pb-0">
              <span className="text-slate-400">
                <span className="text-white font-medium mr-2">{log.action}:</span> 
                {log.details}
              </span>
              <span className="font-mono text-slate-500 bg-slate-900 px-2 py-1 rounded">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};