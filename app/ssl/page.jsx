'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import SslModal from '@/components/SslModal';
import { 
  ShieldCheck, 
  Plus, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  Clock,
  Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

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

  const handleDeleteCert = async (certId, domain) => {
    if (!confirm(`Are you sure you want to remove the SSL certificate for '${domain}'? Any hosts using this certificate will revert to unlinked status.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/ssl?id=${certId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchCerts();
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchCerts();
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar onRefreshData={fetchCerts} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center space-x-2">
                <ShieldCheck className="h-6 w-6 text-primary" />
                <span>SSL & TLS Certificates Manager</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Automate free Let's Encrypt certificates with Certbot or import custom enterprise keys
              </p>
            </div>

            <Button
              variant="gradient"
              size="sm"
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-bold h-9"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              <span>Add SSL Certificate</span>
            </Button>
          </div>

          {/* Certificates Responsive Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {certificates.length === 0 ? (
              <div className="md:col-span-3 p-12 text-center rounded-2xl bg-card border border-dashed border-border text-xs text-muted-foreground space-y-3">
                <ShieldCheck className="h-10 w-10 mx-auto text-muted-foreground/60" />
                <p>No SSL certificates issued yet.</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsModalOpen(true)}
                >
                  Request Let's Encrypt Certificate
                </Button>
              </div>
            ) : (
              certificates.map((cert) => (
                <Card key={cert.id} className="p-5 border-border bg-card/90 shadow-xl space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-[10px] text-primary border-primary/30 uppercase tracking-wider">
                        {cert.provider === 'letsencrypt' ? "Let's Encrypt" : 'Custom SSL'}
                      </Badge>

                      <div className="flex items-center space-x-2">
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
                          <span className="flex items-center space-x-1 text-[11px] text-destructive font-medium">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Expired</span>
                          </span>
                        )}

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteCert(cert.id, cert.domain)}
                          title="Delete Certificate"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-foreground font-mono">{cert.domain}</h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5 font-mono truncate">{cert.cert_path}</p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border space-y-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center space-x-1.5">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>Expires On:</span>
                      </span>
                      <span className="font-semibold text-foreground">
                        {cert.expires_at ? new Date(cert.expires_at).toLocaleDateString() : 'Auto-renew'}
                      </span>
                    </div>

                    {cert.days_remaining !== undefined && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center space-x-1.5">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>Remaining:</span>
                        </span>
                        <span className={`font-semibold ${cert.days_remaining < 15 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {cert.days_remaining} days
                        </span>
                      </div>
                    )}
                  </div>
                </Card>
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
