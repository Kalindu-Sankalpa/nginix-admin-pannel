'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import ProcessList from '@/components/ProcessList';
import HostModal from '@/components/HostModal';
import { Cpu, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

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
        const data = await res.json();
        setProcesses(data);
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
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar onRefreshData={fetchProcesses} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center space-x-2">
                <Cpu className="h-6 w-6 text-primary" />
                <span>VPS Applications & Port Scanner</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Scan active TCP listeners, PM2 daemon processes, and map proxy domains with 1 click
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchProcesses}
              disabled={loading}
              loading={loading}
              className="text-xs h-9"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              <span>Rescan VPS Ports</span>
            </Button>
          </div>

          <ProcessList processes={processes} onDeployApp={handleDeployApp} />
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
