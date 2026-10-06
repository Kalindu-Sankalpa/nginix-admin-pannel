'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import LogViewer from '@/components/LogViewer';
import { FileText } from 'lucide-react';

export default function LogsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center space-x-2">
                <FileText className="h-6 w-6 text-primary" />
                <span>Real-Time Nginx Log Streamer</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Live stream access and error events, detect 502 Bad Gateway failures, and monitor incoming traffic
              </p>
            </div>
          </div>

          <LogViewer />
        </main>
      </div>
    </div>
  );
}
