'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  RefreshCw, 
  Trash2, 
  Search, 
  Filter, 
  AlertTriangle, 
  CheckCircle, 
  HelpCircle,
  Play,
  Pause
} from 'lucide-react';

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
            // Keep last 400 lines in memory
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

  const clearLogs = () => {
    setLogs([]);
  };

  // Filter logs by status code & search query
  const filteredLogs = logs.filter(line => {
    if (searchQuery && !line.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }

    if (filterCode === 'all') return true;
    if (filterCode === '2xx') return /" (2\d\d) /.test(line) || / 200 /.test(line);
    if (filterCode === '3xx') return /" (3\d\d) /.test(line);
    if (filterCode === '4xx') return /" (4\d\d) /.test(line);
    if (filterCode === '5xx') return /" (5\d\d) /.test(line) || /\[error\]/.test(line) || / 502 /.test(line);
    return true;
  });

  const getLineClass = (line) => {
    if (/ 502 | 500 | 503 | 504 |\[error\]/.test(line)) {
      return 'text-rose-400 bg-rose-950/20';
    }
    if (/ 404 | 403 | 400 |\[warn\]/.test(line)) {
      return 'text-amber-300 bg-amber-950/10';
    }
    if (/ 200 | 201 | 204 /.test(line)) {
      return 'text-emerald-300';
    }
    if (/ 301 | 302 | 304 | 307 /.test(line)) {
      return 'text-cyan-300';
    }
    return 'text-slate-300';
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="p-4 rounded-2xl bg-[#0f172a] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Stream & Type */}
        <div className="flex items-center space-x-3">
          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setLogType('access')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                logType === 'access' 
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Access Logs
            </button>
            <button
              onClick={() => setLogType('error')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                logType === 'error' 
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Error Logs
            </button>
          </div>

          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px]">
            <span className={`h-2 w-2 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
            <span className="text-slate-300 font-medium">{isConnected ? 'Live Stream Active' : 'Connecting...'}</span>
          </div>
        </div>

        {/* Middle: Filter badges */}
        <div className="flex items-center space-x-1.5 text-xs">
          {['all', '2xx', '3xx', '4xx', '5xx'].map((code) => (
            <button
              key={code}
              onClick={() => setFilterCode(code)}
              className={`px-2.5 py-1 rounded-lg font-semibold uppercase text-[10px] transition ${
                filterCode === code
                  ? 'bg-slate-700 text-white border border-slate-600'
                  : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {code}
            </button>
          ))}
        </div>

        {/* Right: Search & Actions */}
        <div className="flex items-center space-x-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search in logs..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="bg-[#090d16] border border-slate-700/80 rounded-xl pl-8 pr-3 py-1 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-44"
            />
          </div>

          <button
            onClick={() => setIsPaused(!isPaused)}
            title={isPaused ? 'Resume live autoscroll' : 'Pause live autoscroll'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
          >
            {isPaused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-amber-400" />}
          </button>

          <button
            onClick={clearLogs}
            title="Clear display logs"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 border border-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Console */}
      <div className="rounded-2xl bg-[#060911] border border-slate-800/80 shadow-2xl p-4 font-mono text-xs overflow-hidden">
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-800 text-[11px] text-slate-500">
          <div className="flex items-center space-x-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80 inline-block"></span>
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80 inline-block"></span>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80 inline-block"></span>
            <span className="ml-2 text-slate-400">/var/log/nginx/{logType}.log</span>
          </div>
          <span>{filteredLogs.length} events logged</span>
        </div>

        <div className="h-[480px] overflow-y-auto space-y-1 pr-2">
          {filteredLogs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-600 italic">
              No matching log entries available
            </div>
          ) : (
            filteredLogs.map((line, idx) => (
              <div 
                key={idx} 
                className={`py-0.5 px-2 rounded font-mono leading-relaxed break-all transition ${getLineClass(line)}`}
              >
                <span className="text-slate-600 select-none mr-3 text-[10px]">{idx + 1}</span>
                <span>{line}</span>
              </div>
            ))
          )}
          <div ref={consoleBottomRef} />
        </div>
      </div>
    </div>
  );
}
