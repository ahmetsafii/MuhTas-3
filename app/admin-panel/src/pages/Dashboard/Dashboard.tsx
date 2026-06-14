import { useEffect, useState } from 'react'; 
import { Users, Smartphone, Wifi, Brain, Package, Loader2 } from 'lucide-react';
import { api } from '../../api/apiClient';
// 1. MUST IMPORT THE MAP COMPONENT
import { SalesMap } from '../../components/UI/SalesMap'; 

export const Dashboard = () => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await api.dashboard.getStats();
        if (response.success && response.data) {
          setStats(response.data);
        } else if (response.total_users !== undefined) {
           setStats(response);
        }
      } catch (error) {
        console.error("Failed to fetch dashboard stats", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-500" size={48} />
      </div>
    );
  }

  // --- Exact Data Parsing ---
  const totalUsers = stats?.total_users || 0;
  const claimedDevices = stats?.claimed_devices || 0;
  const onlineDevices = stats?.online_devices || 0;
  const inventoryDevices = stats?.total_inventory || 0; 
  
  // Format AI Accuracy safely
  let aiAccuracy = "0%";
  if (stats?.ai_accuracy?.accuracy_percentage !== undefined) {
    const rate = Number(stats.ai_accuracy.accuracy_percentage);
    aiAccuracy = `${rate.toFixed(0)}%`;
  }

  // --- Map Data ---
  const regionalSales = stats?.regional_sales || [];

  return (
    <div className="p-8 max-w-7xl mx-auto">
      
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">System Overview</h1>
          <p className="text-sm text-slate-400 mt-1">Real-time platform metrics</p>
        </div>
      </div>

      <div className="space-y-6">
        
        {/* Top Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <MetricCard title="Total Users" value={totalUsers} icon={<Users size={18} className="text-blue-400" />} />
          <MetricCard title="Claimed Devices" value={claimedDevices} icon={<Smartphone size={18} className="text-indigo-400" />} />
          <MetricCard title="Online Devices" value={onlineDevices} icon={<Wifi size={18} className="text-green-400" />} />
          <MetricCard title="Inventory" value={inventoryDevices} icon={<Package size={18} className="text-amber-400" />} />
          <MetricCard title="AI Model Accuracy" value={aiAccuracy} icon={<Brain size={18} className="text-purple-400" />} />
        </div>

        {/* 2. PROPERLY PLACED MAP COMPONENT */}
{/* Map Section - Stripped of container styling */}
<div className="mt-8">
  <div className="flex items-baseline justify-between mb-4">
    <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Global Reach</h2>
  </div>
  
  <div className="h-[450px] w-full relative">
    {regionalSales.length > 0 ? (
      <SalesMap data={regionalSales} />
    ) : (
      <div className="flex items-center justify-center h-full text-slate-600">
        Initializing global data...
      </div>
    )}
  </div>
</div>

      </div>
    </div>
  );
};

// --- Reusable Mini Components ---

// 3. CLEANED UP METRIC CARD (Removed the broken Bar component entirely)
const MetricCard = ({ title, value, icon }: any) => (
  <div className="bg-[#131825] border border-slate-800 rounded-xl p-4 flex flex-col justify-between h-32">
    <div className="flex justify-between items-start">
      <div className="w-8 h-8 rounded-lg bg-slate-800/50 flex items-center justify-center">
        {icon}
      </div>
    </div>
    <div>
      <p className="text-xs text-slate-400 mb-1">{title}</p>
      <p className="text-2xl font-bold text-white">{value}</p>
    </div>
  </div>
);