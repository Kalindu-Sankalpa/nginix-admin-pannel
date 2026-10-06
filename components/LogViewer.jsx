'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  RefreshCw, 
  Trash2, 
  Search, 
  AlertTriangle, 
  Play, 
  Pause,
  Terminal,
  Activity
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

export default function LogViewer() {
  const [logType, setLogType] = useState('access');
  const [logs, setLogs] = useState([]);
  const [filterCode, setFilterCode] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPaused, setIsPaused] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const consoleBottomRef = useRef(null);

  useEffect(() => {
    setLogs([]);
    setIsConnected(false);

    const eventSource = new EventSource(`/api/logs/stream?type=${logType}`);

    eventSource.onopen = () => {
      setIsConnected(true);
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.lines && Array.isArray(data.lines)) {
          setLogs(prev => {
            if (isPaused) return prev;
            const updated = [...prev, ...data.lines];
            return updated.slice(-400);
          });
        }
      } catch (e) {}
    };

    eventSource.onerror = () => {
      setIsConnected(false);
    };

    return () => {
      eventSource.close();
    };
  }, [logType, isPaused]);

  useEffect(() => {
    if (!isPaused && consoleBottomRef.current) {
      consoleBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isPaused]);

  const filteredLogs = logs.filter(log => {
    const text = typeof log === 'string' ? log : JSON.stringify(log);
    const matchesSearch = searchQuery === '' || text.toLowerCase().includes(searchQuery.toLowerCase());

    if (filterCode === 'all') return matchesSearch;
    if (filterCode === '2xx') return matchesSearch && /" 2\d\d /.test(text);
    if (filterCode === '3xx') return matchesSearch && /" 3\d\d /.test(text);
    if (filterCode === '4xx') return matchesSearch && /" 4\d\d /.test(text);
    if (filterCode === '5xx') return matchesSearch && /" 5\d\d /.test(text);
    return matchesSearch;
  });

  const getLogLineStyle = (line) => {
    if (logType === 'error' || /" 5\d\d /.test(line) || /\[error\]/i.test(line)) {
      return 'text-rose-400 bg-rose-950/20';
    }
    if (/" 4\d\d /.test(line) || /\[warn\]/i.test(line)) {
      return 'text-amber-400 bg-amber-950/20';
    }
    if (/" 3\d\d /.test(line)) {
      return 'text-sky-300';
    }
    if (/" 2\d\d /.test(line)) {
      return 'text-emerald-400';
    }
    return 'text-slate-300';
  };

  return (
    <Card className="border-border bg-card/90 shadow-xl overflow-hidden flex flex-col h-[75vh]">
      {/* Log Controls Header */}
      <div className="p-4 border-b border-border bg-card/50 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={logType} onValueChange={setLogType}>
            <TabsList className="h-8">
              <TabsTrigger value="access" className="text-xs px-3">
                Access Log
              </TabsTrigger>
              <TabsTrigger value="error" className="text-xs px-3">
                Error Log
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Badge variant={isConnected ? "success" : "warning"} className="text-[10px] py-0.5">
            <span className={`h-1.5 w-1.5 rounded-full mr-1.5 ${isConnected ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
            {isConnected ? 'Live Stream' : 'Connecting...'}
          </Badge>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-48">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              placeholder="Search IP, path..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          {logType === 'access' && (
            <div className="flex items-center space-x-1 bg-muted/40 p-0.5 rounded-lg border border-border">
              {['all', '2xx', '3xx', '4xx', '5xx'].map(c => (
                <button
                  key={c}
                  onClick={() => setFilterCode(c)}
                  className={`text-[10px] font-bold px-2 py-1 rounded transition-colors ${
                    filterCode === c ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {c.toUpperCase()}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center space-x-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs px-2.5"
              onClick={() => setIsPaused(!isPaused)}
            >
              {isPaused ? <Play className="h-3 w-3 mr-1 text-emerald-400" /> : <Pause className="h-3 w-3 mr-1 text-amber-400" />}
              <span>{isPaused ? 'Resume' : 'Pause'}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => setLogs([])}
              title="Clear screen"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Terminal Output */}
      <div className="flex-1 bg-background/95 p-4 overflow-y-auto font-mono text-[11px] leading-relaxed space-y-1 select-text">
        {filteredLogs.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            {isConnected ? 'Waiting for incoming server requests...' : 'Connecting to Nginx log pipe...'}
          </div>
        ) : (
          filteredLogs.map((line, idx) => (
            <div key={idx} className={`p-1 rounded break-all ${getLogLineStyle(line)}`}>
              {line}
            </div>
          ))
        )}
        <div ref={consoleBottomRef} />
      </div>

      {/* Bottom Info Status */}
      <div className="p-2.5 border-t border-border bg-card/30 flex items-center justify-between text-[11px] text-muted-foreground shrink-0">
        <span>Displaying {filteredLogs.length} buffered lines</span>
        <span>/var/log/nginx/{logType}.log</span>
      </div>
    </Card>
  );
}
