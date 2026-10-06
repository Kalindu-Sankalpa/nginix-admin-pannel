import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getNginxPaths, testNginxConfig, reloadNginx, safeWriteSystemFile } from '@/lib/nginx-service';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const fileQuery = searchParams.get('file');

  const paths = getNginxPaths();
  const availableDir = paths.sitesAvailable;

  // If a specific file is requested, return its content
  if (fileQuery) {
    // Sanitize filename to prevent directory traversal
    const safeName = path.basename(fileQuery);
    const fullPath = fileQuery === 'nginx.conf' 
      ? path.join(paths.confDir, 'nginx.conf')
      : path.join(availableDir, safeName);

    if (!fs.existsSync(fullPath)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    try {
      const content = fs.readFileSync(fullPath, 'utf8');
      return NextResponse.json({ filename: safeName, filepath: fullPath, content });
    } catch (e) {
      return NextResponse.json({ error: e.message }, { status: 500 });
    }
  }

  // Otherwise, list all available config files
  try {
    const files = [];
    
    // Add main nginx.conf if exists
    const mainConfPath = path.join(paths.confDir, 'nginx.conf');
    if (fs.existsSync(mainConfPath)) {
      const stats = fs.statSync(mainConfPath);
      files.push({
        name: 'nginx.conf',
        path: mainConfPath,
        type: 'main',
        size: stats.size,
        modifiedAt: stats.mtime
      });
    }

    // List files in sites-available
    if (fs.existsSync(availableDir)) {
      const siteFiles = fs.readdirSync(availableDir);
      for (const f of siteFiles) {
        if (f.endsWith('.conf') || !f.startsWith('.')) {
          const full = path.join(availableDir, f);
          const enabledPath = path.join(paths.sitesEnabled, f);
          const stats = fs.statSync(full);
          files.push({
            name: f,
            path: full,
            type: 'site',
            isEnabled: fs.existsSync(enabledPath),
            size: stats.size,
            modifiedAt: stats.mtime
          });
        }
      }
    }

    return NextResponse.json({ files });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

async function handleSaveConfig(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const rawFile = body.filename || body.file;
    const content = body.content;

    if (!rawFile || content === undefined) {
      return NextResponse.json({ error: 'Filename and content are required' }, { status: 400 });
    }

    const paths = getNginxPaths();
    const safeName = path.basename(rawFile);
    const targetPath = safeName === 'nginx.conf' 
      ? path.join(paths.confDir, 'nginx.conf') 
      : path.join(paths.sitesAvailable, safeName);

    // Read previous content for rollback
    let previousContent = null;
    if (fs.existsSync(targetPath)) {
      previousContent = fs.readFileSync(targetPath, 'utf8');
    }

    // Save pre-save backup
    const db = getDb();
    if (previousContent) {
      db.prepare(`
        INSERT INTO config_backups (filename, filepath, content, action)
        VALUES (?, ?, ?, 'manual_edit')
      `).run(safeName, targetPath, previousContent);
    }

    // Write new content safely (handles root permissions via sudo fallback if needed)
    await safeWriteSystemFile(targetPath, content);

    // Run syntax test
    const testResult = await testNginxConfig();
    if (!testResult.success) {
      // Rollback to original content
      if (previousContent !== null) {
        await safeWriteSystemFile(targetPath, previousContent);
      }
      return NextResponse.json({
        error: `Syntax test failed. Changes were automatically reverted.\n${testResult.output}`,
        output: testResult.output
      }, { status: 422 });
    }

    // Gracefully reload
    await reloadNginx();

    // Audit log
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'edit_config', ?)
    `).run(user.email, `Manually updated configuration file '${safeName}'`);

    return NextResponse.json({ success: true, message: `Configuration '${safeName}' saved and Nginx reloaded!` });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to save configuration' }, { status: 500 });
  }
}

export async function POST(request) {
  return handleSaveConfig(request);
}

export async function PUT(request) {
  return handleSaveConfig(request);
}
