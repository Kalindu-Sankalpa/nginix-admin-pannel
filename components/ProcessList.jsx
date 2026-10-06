'use client';

import React from 'react';
import { 
  Cpu, 
  Server, 
  Activity, 
  ArrowRight, 
  Sparkles,
  Radio
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';

export default function ProcessList({ processes, onDeployApp }) {
  const { pm2Processes = [], listeningPorts = [], recommendedApps = [] } = processes || {};

  return (
    <div className="space-y-6">
      {/* 1-Click Deployment Recommendations */}
      {recommendedApps.length > 0 && (
        <Card className="border-primary/30 bg-primary/5 shadow-xl">
          <CardHeader className="pb-3">
            <div className="flex items-center space-x-2 text-primary">
              <Sparkles className="h-5 w-5" />
              <CardTitle className="text-sm">1-Click VPS Deployments Detected</CardTitle>
            </div>
            <CardDescription>
              We discovered unproxied services running on your VPS. Click below to map a domain directly to the local port:
            </CardDescription>
          </CardHeader>

          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recommendedApps.map((app, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-card border border-border flex items-center justify-between hover:border-primary/40 transition-colors"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="h-2 w-2 rounded-full bg-primary"></span>
                    <span className="text-xs font-semibold text-foreground">{app.name}</span>
                  </div>
                  <span className="text-[11px] text-primary font-mono">Port :{app.port}</span>
                </div>

                <Button
                  size="sm"
                  variant="gradient"
                  onClick={() => onDeployApp(app)}
                  className="h-8 text-xs font-bold"
                >
                  <span>Deploy</span>
                  <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* PM2 Applications */}
      <Card className="border-border bg-card/90 shadow-xl">
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-primary">
              <Cpu className="h-4 w-4" />
              <CardTitle className="text-sm">Active PM2 Applications ({pm2Processes.length})</CardTitle>
            </div>
            <Badge variant="outline" className="text-[10px]">Node / Bun / Python</Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {pm2Processes.length === 0 ? (
            <p className="p-6 text-xs text-muted-foreground text-center">
              No PM2 processes currently detected on this VPS.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>App Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>CPU</TableHead>
                  <TableHead>Memory</TableHead>
                  <TableHead>Uptime</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pm2Processes.map((p, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-semibold text-foreground">{p.name}</TableCell>
                    <TableCell>
                      <Badge variant={p.status === 'online' ? 'success' : 'destructive'} className="text-[10px]">
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">{p.cpu || '0%'}</TableCell>
                    <TableCell className="font-mono">{p.memory || '0 MB'}</TableCell>
                    <TableCell className="text-muted-foreground">{p.uptime || 'Active'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Listening Ports */}
      <Card className="border-border bg-card/90 shadow-xl">
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-foreground">
              <Radio className="h-4 w-4" />
              <CardTitle className="text-sm">VPS Active Listening Ports ({listeningPorts.length})</CardTitle>
            </div>
            <Badge variant="secondary" className="text-[10px]">TCP Listeners</Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {listeningPorts.length === 0 ? (
            <p className="p-6 text-xs text-muted-foreground text-center">
              No listening ports discovered.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Port</TableHead>
                  <TableHead>Process / Service</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listeningPorts.map((lp, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-mono font-bold text-primary">:{lp.port}</TableCell>
                    <TableCell className="font-medium text-foreground">{lp.process || 'Service'}</TableCell>
                    <TableCell className="font-mono text-muted-foreground">{lp.address || '0.0.0.0'}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() => onDeployApp({ name: lp.process || `Port ${lp.port}`, port: lp.port })}
                      >
                        Map Domain
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
