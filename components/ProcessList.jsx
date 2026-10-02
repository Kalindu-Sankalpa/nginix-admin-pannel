'use client';

import React from 'react';
import { 
  Cpu, 
  Server, 
  Activity, 
  Zap, 
  CheckCircle2, 
  ArrowRight, 
  Radio, 
  Layers,
  Sparkles
} from 'lucide-react';

export default function ProcessList({ processes, onDeployApp }) {
  const { pm2Processes = [], listeningPorts = [], recommendedApps = [] } = processes || {};

  return (
    <div className="space-y-6">
      {/* 1-Click Deployment Recommendations */}
      {recommendedApps.length > 0 && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-cyan-950/40 via-slate-900 to-teal-950/30 border border-cyan-500/30 space-y-3 shadow-lg">
          <div className="flex items-center space-x-2 text-cyan-300">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <h3 className="text-sm font-bold">1-Click VPS Deployments Detected</h3>
          </div>
          <p className="text-xs text-slate-300">
            We discovered unproxied services running on your VPS. Click below to map a domain directly to the local port:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {recommendedApps.map((app, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-[#090d16]/90 border border-slate-700/80 flex items-center justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="h-2 w-2 rounded-full bg-cyan-400"></span>
                    <span className="text-xs font-semibold text-slate-200">{app.name}</span>
                  </div>
                  <span className="text-[11px] text-cyan-400 font-mono">Port :{app.port}</span>
                </div>
                <button
                  onClick={() => onDeployApp(app)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition shadow active:scale-95"
                >
                  <span>Deploy</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PM2 Node & App Ecosystem */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Active PM2 Applications ({pm2Processes.length})
          </h3>
        </div>

        {pm2Processes.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-[#0f172a] border border-slate-800 text-slate-500 text-xs">
            No PM2 processes currently running on this VPS.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pm2Processes.map(p => (
              <div key={p.id} className="p-4 rounded-2xl bg-[#0f172a] border border-slate-800/80 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${p.status === 'online' ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                    <span className="text-xs font-bold text-slate-100">{p.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">PID {p.pid}</span>
                  </div>
                  <div className="flex items-center space-x-3 text-[11px] text-slate-400">
                    <span>RAM: {p.memoryMb} MB</span>
                    <span>CPU: {p.cpu}%</span>
                    <span>Restarts: {p.restartCount}</span>
                  </div>
                </div>

                {p.port && (
                  <button
                    onClick={() => onDeployApp({ name: p.name, port: p.port, domain: `${p.name.toLowerCase()}.masteracademy.lk` })}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold border border-slate-700"
                  >
                    <span>:{p.port}</span>
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Listening Network Ports */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2">
          <Radio className="h-4 w-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Open Listening Ports & Daemons ({listeningPorts.length})
          </h3>
        </div>

        <div className="rounded-2xl bg-[#0f172a] border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-[#0c1220] text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Port</th>
                  <th className="px-4 py-3">Protocol</th>
                  <th className="px-4 py-3">Process / Service</th>
                  <th className="px-4 py-3">Nginx Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {listeningPorts.map((lp, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30 transition">
                    <td className="px-4 py-3 font-mono font-bold text-cyan-400">:{lp.port}</td>
                    <td className="px-4 py-3 text-slate-400">{lp.protocol}</td>
                    <td className="px-4 py-3 font-medium text-slate-200">
                      {lp.processName} {lp.isPm2 && <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded ml-1">PM2</span>}
                    </td>
                    <td className="px-4 py-3">
                      {lp.alreadyProxied ? (
                        <span className="inline-flex items-center space-x-1 text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Proxied ({lp.proxiedHost?.domain})</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Unproxied</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!lp.alreadyProxied && (
                        <button
                          onClick={() => onDeployApp({ name: lp.processName, port: lp.port, domain: `app-${lp.port}.masteracademy.lk` })}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-semibold text-[11px]"
                        >
                          Proxy with Nginx
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
