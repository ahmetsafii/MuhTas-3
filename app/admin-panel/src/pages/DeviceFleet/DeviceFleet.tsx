import React, { useState, useEffect } from 'react';
import { Search, Plus, Cpu, Loader2, Trash2, X, Wifi, WifiOff, User as UserIcon, Activity } from 'lucide-react';
import { api } from '../../api/apiClient';

// --- Types mapping exactly to your backend JSON ---
interface Device {
  inventory_id: number;
  serial_number: string;
  model_number: string | null;
  device_type: string;
  is_claimed: number | boolean;
  manufactured_at: string;
  device_id: number | null;
  custom_name: string | null;
  is_online: number | boolean;
  last_seen: string | null;
  user_id: number | null;
  user_email: string | null;
  user_name: string | null;
}

type TabFilter = 'ALL' | 'CLAIMED' | 'UNCLAIMED';

export const DeviceFleet: React.FC = () => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filtering & Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<TabFilter>('ALL');
  
  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newDevice, setNewDevice] = useState({
    serial_number: '',
    model_number: 'v1.0',
    device_type: 'HUB'
  });

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const response = await api.devices.getAll();
      if (response.success && Array.isArray(response.data)) {
        setDevices(response.data);
      } else if (Array.isArray(response)) {
        setDevices(response);
      }
    } catch (error) {
      console.error("Failed to fetch devices", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.devices.addDevice(newDevice);
      setShowAddModal(false);
      setNewDevice({ serial_number: '', model_number: 'v1.0', device_type: 'HUB' });
      fetchDevices(); 
    } catch (error) {
      console.error("Failed to add device", error);
      alert("Failed to add device. Check console for details.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Filtering Logic ---
  const filteredDevices = devices.filter(d => {
    // 1. Tab Filter
    const isClaimed = !!d.is_claimed; // converts 1/0 to true/false
    if (activeTab === 'CLAIMED' && !isClaimed) return false;
    if (activeTab === 'UNCLAIMED' && isClaimed) return false;

    // 2. Search Filter
    const term = searchTerm.toLowerCase();
    return (
      d.serial_number?.toLowerCase().includes(term) || 
      d.user_email?.toLowerCase().includes(term) ||
      d.user_name?.toLowerCase().includes(term) ||
      d.custom_name?.toLowerCase().includes(term) ||
      d.device_type?.toLowerCase().includes(term)
    );
  });

  if (loading && devices.length === 0) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-500" size={48} />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-8 max-w-7xl mx-auto relative">
      
      {/* Header & Register Button */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Device Fleet</h1>
          <p className="text-sm text-slate-400 mt-1">Manage hardware inventory and assignments</p>
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
        >
          <Plus size={16} />
          Register Device
        </button>
      </div>

      {/* Tabs & Search Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-[#131825] p-4 rounded-xl border border-slate-800">
        
        {/* Tabs */}
        <div className="flex bg-slate-900/50 p-1 rounded-lg border border-slate-800 w-full md:w-auto">
          {(['ALL', 'CLAIMED', 'UNCLAIMED'] as TabFilter[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 md:flex-none px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                activeTab === tab 
                  ? 'bg-slate-700 text-white shadow' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {tab === 'ALL' ? 'All Devices' : tab === 'CLAIMED' ? 'Claimed' : 'In Inventory'}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input 
            type="text" 
            placeholder="Search serial, user, or name..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Table Area */}
      <div className="bg-[#131825] border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900/50 border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
                <th className="p-4 font-medium">Hardware Info</th>
                <th className="p-4 font-medium">Owner</th>
                <th className="p-4 font-medium">Status</th>
                <th className="p-4 font-medium">Activity</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {filteredDevices.map((device) => (
                <tr key={device.inventory_id} className="hover:bg-slate-800/30 transition-colors">
                  
                  {/* Hardware Info */}
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-800 flex flex-col items-center justify-center border border-slate-700 text-slate-400">
                        <Cpu size={18} className={device.device_type === 'HUB' ? 'text-blue-400' : 'text-slate-400'} />
                      </div>
                      <div>
                        <p className="text-white font-medium">
                          {device.custom_name || `${device.device_type} (Unassigned)`}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700">
                            {device.device_type}
                          </span>
                          <span className="text-xs text-slate-500 font-mono">{device.serial_number}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Owner Info */}
                  <td className="p-4">
                    {device.is_claimed && device.user_name ? (
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                          <UserIcon size={12} />
                        </div>
                        <div>
                          <p className="text-slate-200 font-medium text-xs">{device.user_name}</p>
                          <p className="text-[10px] text-slate-500">{device.user_email}</p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500 italic">No Owner</span>
                    )}
                  </td>

                  {/* Status (Online/Offline/Inventory) */}
                  <td className="p-4">
                    {device.is_claimed ? (
                      device.is_online ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                          <Wifi size={12} /> Online
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
                          <WifiOff size={12} /> Offline
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        <Activity size={12} /> In Inventory
                      </span>
                    )}
                  </td>

                  {/* Activity / Last Seen */}
                  <td className="p-4">
                    {device.last_seen ? (
                      <div>
                        <p className="text-xs text-slate-300">Last Seen</p>
                        <p className="text-[10px] text-slate-500">{new Date(device.last_seen).toLocaleString()}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">-</p>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2">
                      <button className="p-2 bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-900/50 rounded-lg transition-colors" title="Delete Device">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              
              {filteredDevices.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    No devices match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- ADD DEVICE MODAL --- */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#131825] border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl relative">
            <button onClick={() => setShowAddModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors">
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold text-white mb-6">Register New Device</h2>
            <form onSubmit={handleAddDevice} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 uppercase">Serial Number</label>
                <input 
                  type="text" required value={newDevice.serial_number}
                  onChange={(e) => setNewDevice({...newDevice, serial_number: e.target.value.toUpperCase()})}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 uppercase">Model Number</label>
                  <input 
                    type="text" required value={newDevice.model_number}
                    onChange={(e) => setNewDevice({...newDevice, model_number: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 uppercase">Device Type</label>
                  <select 
                    value={newDevice.device_type}
                    onChange={(e) => setNewDevice({...newDevice, device_type: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="HUB">HUB</option>
                    <option value="RELAY">RELAY</option>
                    <option value="MOTION">MOTION</option>
                  </select>
                </div>
              </div>
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 px-4 py-2.5 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 disabled:opacity-50">
                  {isSubmitting ? 'Registering...' : 'Register'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};