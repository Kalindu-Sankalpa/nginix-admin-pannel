'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import ProcessList from '@/components/ProcessList';
import HostModal from '@/components/HostModal';
import { Cpu, RefreshCw, Layers } from 'lucide-react';

export default function ProcessesPage() {
  const [processes, setProcesses] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [prefillApp, setPrefillApp] = useState(null);

  const fetchProcesses = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/processes');
      if (res.ok) {
        setProcesses(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProcesses();
  }, []);

  const handleDeployApp = (app) => {
    setPrefillApp(app);
    setIsHostModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col">
      <Navbar onRefreshData={fetchProcesses} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-2">
                <Cpu className="h-6 w-6 text-cyan-400" />
                <span>VPS Applications & Port Detective</span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Auto-discover running PM2 microservices and open network ports for instant 1-click deployment
              </p>
            </div>

            <button
              onClick={fetchProcesses}
              disabled={loading}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
              <span>Rescan VPS Services</span>
            </button>
          </div>

          {loading && !processes ? (
            <div className="p-12 text-center text-slate-500 text-xs">Scanning active VPS daemons & ports...</div>
          ) : (
            <ProcessList processes={processes} onDeployApp={handleDeployApp} />
          )}
        </main>
      </div>

      <HostModal
        isOpen={isHostModalOpen}
        onClose={() => {
          setIsHostModalOpen(false);
          setPrefillApp(null);
        }}
        onSave={() => fetchProcesses()}
        prefillData={prefillApp}
      />
    </div>
  );
}
