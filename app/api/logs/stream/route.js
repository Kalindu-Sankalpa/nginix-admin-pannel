import fs from 'fs';
import path from 'path';
import { getNginxPaths } from '@/lib/nginx-service';
import { getSessionUser } from '@/lib/auth';
import { getDataDir } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await getSessionUser();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { searchParams } = new URL(request.url);
  const logType = searchParams.get('type') || 'access'; // 'access' or 'error'

  const paths = getNginxPaths();
  const logFileName = logType === 'error' ? 'error.log' : 'access.log';
  let logFilePath = path.join(paths.logDir, logFileName);

  // If local log file doesn't exist, ensure simulated log directory and file exist with sample lines
  if (!fs.existsSync(logFilePath)) {
    const simLogDir = path.join(getDataDir(), 'nginx-test', 'logs');
    if (!fs.existsSync(simLogDir)) {
      fs.mkdirSync(simLogDir, { recursive: true });
    }
    logFilePath = path.join(simLogDir, logFileName);
    if (!fs.existsSync(logFilePath)) {
      if (logType === 'access') {
        fs.writeFileSync(logFilePath, `127.0.0.1 - - [${new Date().toUTCString()}] "GET / HTTP/1.1" 200 612 "-" "Mozilla/5.0"\n127.0.0.1 - - [${new Date().toUTCString()}] "GET /api/quizzes HTTP/1.1" 200 4096 "http://quiz.academy.lk" "Mozilla/5.0"\n`);
      } else {
        fs.writeFileSync(logFilePath, `${new Date().toISOString()} [notice] 1234#1234: using the "epoll" event method\n${new Date().toISOString()} [notice] 1234#1234: NginxPulse log monitor ready\n`);
      }
    }
  }

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const sendEvent = (data) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      // Send initial recent lines
      try {
        if (fs.existsSync(logFilePath)) {
          const content = fs.readFileSync(logFilePath, 'utf8');
          const lines = content.split('\n').filter(Boolean).slice(-100);
          sendEvent({ type: 'initial', lines, file: logFileName });
        }
      } catch (e) {
        sendEvent({ type: 'error', message: 'Could not read log file: ' + e.message });
      }

      // Track file size for incremental reads
      let lastSize = 0;
      try {
        if (fs.existsSync(logFilePath)) {
          lastSize = fs.statSync(logFilePath).size;
        }
      } catch (e) {}

      // Keepalive heartbeat counter
      let tick = 0;

      // Interval watcher for tailing
      const intervalId = setInterval(() => {
        tick++;
        // Send heartbeat ping every 15s to keep proxy connections alive
        if (tick % 15 === 0) {
          try {
            controller.enqueue(encoder.encode(': ping\n\n'));
          } catch (e) {}
        }

        try {
          if (fs.existsSync(logFilePath)) {
            const currentSize = fs.statSync(logFilePath).size;
            if (currentSize > lastSize) {
              const streamChunk = fs.createReadStream(logFilePath, {
                start: lastSize,
                end: currentSize,
                encoding: 'utf8'
              });

              let chunkData = '';
              streamChunk.on('data', chunk => {
                chunkData += chunk;
              });

              streamChunk.on('error', err => {
                console.error('Log streamer streamChunk error:', err.message);
              });

              streamChunk.on('end', () => {
                lastSize = currentSize;
                const newLines = chunkData.split('\n').filter(Boolean);
                if (newLines.length > 0) {
                  sendEvent({ type: 'update', lines: newLines });
                }
              });
            } else if (currentSize < lastSize) {
              // Log rotated
              lastSize = currentSize;
            }
          }
        } catch (err) {
          // Silent polling error
        }
      }, 1000);

      // Clean up on disconnect
      request.signal.addEventListener('abort', () => {
        clearInterval(intervalId);
        try {
          controller.close();
        } catch (e) {}
      });
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
