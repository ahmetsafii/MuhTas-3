import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { UserManagement } from './pages/UserManagement';
import { DeviceFleet } from './pages/DeviceFleet';
import { SupportAndFeedback } from './pages/Support';
import { AiReports } from './pages/AiReports';

import { ShieldCheck } from 'lucide-react';
import { Layout } from './components/Layout';

// --- Splash Screen Component ---
const SplashScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onComplete, 500); 
    }, 2500); 
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className={`fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      <div className="relative mb-8 animate-fade-in">
        <div className="absolute inset-0 bg-blue-500/20 blur-3xl rounded-full animate-pulse-slow"></div>
        <div className="relative bg-slate-900 p-6 rounded-2xl border border-slate-800 shadow-2xl flex items-center justify-center">
           <ShieldCheck size={64} className="text-blue-500" />
        </div>
      </div>
      <div className="text-center animate-fade-in" style={{ animationDelay: '200ms', opacity: 0, animationFillMode: 'forwards' }}>
        <h1 className="text-4xl font-black text-white tracking-tight mb-2 bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
          VitalHome
        </h1>
        <p className="text-slate-400 text-sm tracking-widest uppercase font-medium">IoT Security Platform</p>
      </div>
      <div className="mt-12 flex items-center gap-2 animate-fade-in" style={{ animationDelay: '500ms', opacity: 0, animationFillMode: 'forwards' }}>
         <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce"></div>
         <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce delay-100"></div>
         <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce delay-200"></div>
      </div>
    </div>
  );
};

const AppRoutes = () => {
  const { isAuthenticated } = useAuth();
  const [showSplash, setShowSplash] = useState(true);

  return (
    <>
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      
      <div className={`transition-opacity duration-1000 ${showSplash ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100 min-h-screen'}`}>
        {!showSplash && (
          <BrowserRouter>
            <Routes>
              {/* Login Route */}
              <Route path="/login" element={!isAuthenticated ? <Login /> : <Navigate to="/dashboard" replace />} />
              
              {/* Dashboard Route - NOW WRAPPED IN LAYOUT! */}
              <Route 
                path="/dashboard" 
                element={
                  isAuthenticated ? (
                    <Layout>
                      <Dashboard />
                    </Layout>
                  ) : (
                    <Navigate to="/login" replace />
                  )
                } 
              />
              
              {/* Default catch-all */}
              <Route path="*" element={<Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />} />
              <Route 
                path="/users" 
                element={isAuthenticated ? <Layout><UserManagement /></Layout> : <Navigate to="/login" replace />} 
              />

              <Route 
                path="/devices" 
                element={isAuthenticated ? <Layout><DeviceFleet /></Layout> : <Navigate to="/login" replace />} 
              />

              <Route 
                path="/logs" 
                element={isAuthenticated ? <Layout><SupportAndFeedback /></Layout> : <Navigate to="/login" replace />} 
              />

              <Route 
                path="/ai" 
                element={isAuthenticated ? <Layout><AiReports /></Layout> : <Navigate to="/login" replace />} 
              />
            </Routes>
          </BrowserRouter>
        )}
      </div>
    </>
  );
};

// --- Main App Wrapper ---
const App = () => {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
};

export default App;