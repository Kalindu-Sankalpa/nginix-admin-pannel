'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import NginxEditor from '@/components/NginxEditor';
import { FileCode2, ShieldAlert } from 'lucide-react';

export default function ConfigsPage() {
  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-2">
                <FileCode2 className="h-6 w-6 text-cyan-400" />
                <span>Nginx Config Editor & Safe Backups</span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Edit raw configuration files with built-in <code className="text-cyan-300">nginx -t</code> pre-flight checks and automatic version rollbacks
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 text-xs flex items-center space-x-2.5">
            <ShieldAlert className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>
              <strong>Safety Guard Active:</strong> Any manual change is tested with <code className="bg-cyan-950 px-1 py-0.5 rounded text-cyan-300">nginx -t</code> before applying. If syntax errors exist, the server immediately rolls back to prevent downtime.
            </span>
          </div>

          <NginxEditor />
        </main>
      </div>
    </div>
  );
}
