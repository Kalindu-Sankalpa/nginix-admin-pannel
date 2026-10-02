'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import SslModal from '@/components/SslModal';
import { 
  ShieldCheck, 
  Plus, 
  Lock, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw,
  Clock,
  Key
} from 'lucide-react';

export default function SslPage() {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchCerts = async () => {
    try {
      const res = await fetch('/api/ssl');
      if (res.ok) {
        const data = await res.json();
        setCertificates(data.certificates || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCerts();
  }, []);

  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col">
      <Navbar onRefreshData={fetchCerts} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-2">
                <ShieldCheck className="h-6 w-6 text-cyan-400" />
                <span>SSL & TLS Certificates Manager</span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Automate free Let's Encrypt certificates with Certbot or import custom enterprise keys
              </p>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-950/40 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>Add SSL Certificate</span>
            </button>
          </div>

          {/* Certificates Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {certificates.length === 0 ? (
              <div className="md:col-span-3 p-12 text-center rounded-2xl bg-[#0f172a] border border-slate-800 text-slate-500 text-xs space-y-3">
                <ShieldCheck className="h-10 w-10 mx-auto text-slate-600" />
                <p>No SSL certificates issued yet.</p>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-semibold hover:bg-cyan-500/20"
                >
                  Request Let's Encrypt Certificate
                </button>
              </div>
            ) : (
              certificates.map((cert) => (
                <div key={cert.id} className="p-5 rounded-2xl bg-[#0f172a] border border-slate-800/90 shadow-xl space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                        {cert.provider === 'letsencrypt' ? "Let's Encrypt" : 'Custom SSL'}
                      </span>

                      {cert.status === 'active' && (
                        <span className="flex items-center space-x-1 text-[11px] text-emerald-400 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Valid</span>
                        </span>
                      )}
                      {cert.status === 'expiring' && (
                        <span className="flex items-center space-x-1 text-[11px] text-amber-400 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Expiring Soon</span>
                        </span>
                      )}
                      {cert.status === 'expired' && (
                        <span className="flex items-center space-x-1 text-[11px] text-rose-400 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Expired</span>
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-slate-100 font-mono">{cert.domain}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-mono truncate">{cert.cert_path}</p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs text-slate-400">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center space-x-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-500" />
                        <span>Expires On:</span>
                      </span>
                      <span className="font-semibold text-slate-200">
                        {cert.expires_at ? new Date(cert.expires_at).toLocaleDateString() : 'Auto-renew'}
                      </span>
                    </div>

                    {cert.days_remaining !== undefined && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center space-x-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-500" />
                          <span>Remaining:</span>
                        </span>
                        <span className={`font-semibold ${cert.days_remaining < 15 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {cert.days_remaining} days
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      </div>

      <SslModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCertIssued={() => fetchCerts()}
      />
    </div>
  );
}
