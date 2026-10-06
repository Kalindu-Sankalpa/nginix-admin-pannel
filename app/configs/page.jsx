'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import NginxEditor from '@/components/NginxEditor';
import { FileCode2, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';

export default function ConfigsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center space-x-2">
                <FileCode2 className="h-6 w-6 text-primary" />
                <span>Nginx Config Editor & Safe Backups</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Edit raw configuration files with built-in <code className="text-primary font-mono">nginx -t</code> pre-flight checks and automatic version rollbacks
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/20 text-foreground text-xs flex items-center space-x-2.5">
            <ShieldAlert className="h-4 w-4 text-primary shrink-0" />
            <span>
              <strong>Zero-Downtime Engine Active:</strong> Any manual edits are pre-tested with <code className="bg-primary/20 text-primary px-1.5 py-0.5 rounded font-mono">nginx -t</code> before applying. If syntax errors exist, the file rolls back automatically.
            </span>
          </div>

          <NginxEditor />
        </main>
      </div>
    </div>
  );
}
