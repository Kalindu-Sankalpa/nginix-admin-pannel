'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import LogViewer from '@/components/LogViewer';
import { FileText, Activity } from 'lucide-react';

export default function LogsPage() {
  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-2">
                <FileText className="h-6 w-6 text-cyan-400" />
                <span>Real-Time Nginx Log Streamer</span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Live stream access and error events, detect 502 Bad Gateway failures, and monitor incoming HTTP traffic
              </p>
            </div>
          </div>

          <LogViewer />
        </main>
      </div>
    </div>
  );
}
