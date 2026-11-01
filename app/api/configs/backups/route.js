import { NextResponse } from 'next/server';
import fs from 'fs';
import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { testNginxConfig, reloadNginx, safeWriteSystemFile } from '@/lib/nginx-service';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const backups = db.prepare(`
    SELECT id, filename, filepath, action, host_id, created_at, LENGTH(content) as size
    FROM config_backups
    ORDER BY id DESC
    LIMIT 100
  `).all();

  return NextResponse.json({ backups });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { backupId } = await request.json();

    if (!backupId) {
      return NextResponse.json({ error: 'Backup ID is required' }, { status: 400 });
    }

    const db = getDb();
    const backup = db.prepare('SELECT * FROM config_backups WHERE id = ?').get(backupId);

    if (!backup) {
      return NextResponse.json({ error: 'Backup snapshot not found' }, { status: 404 });
    }

    // Save current as backup first
    if (fs.existsSync(backup.filepath)) {
      const current = fs.readFileSync(backup.filepath, 'utf8');
      db.prepare(`
        INSERT INTO config_backups (filename, filepath, content, action, host_id)
        VALUES (?, ?, ?, 'pre_rollback', ?)
      `).run(backup.filename, backup.filepath, current, backup.host_id);
    }

    // Restore backup content safely with sudo permission fallback
    await safeWriteSystemFile(backup.filepath, backup.content);

    // Test Nginx
    const test = await testNginxConfig();
    if (!test.success) {
      return NextResponse.json({ error: `Rollback failed syntax test: ${test.output}` }, { status: 422 });
    }

    await reloadNginx();

    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'rollback_config', ?)
    `).run(user.email, `Restored backup ID #${backupId} for file ${backup.filename}`);

    return NextResponse.json({ success: true, message: `Successfully restored ${backup.filename} to snapshot #${backupId}` });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Rollback failed' }, { status: 500 });
  }
}
