import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionUser, hashPassword } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  settingsRows.forEach(r => {
    settings[r.key] = r.value;
  });

  const recentAudits = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 25').all();

  return NextResponse.json({ settings, user, auditLogs: recentAudits });
}

export async function PUT(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const data = await request.json();
    const db = getDb();

    // Handle password update if provided
    if (data.newPassword) {
      if (data.newPassword.length < 6) {
        return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 });
      }
      const hashed = await hashPassword(data.newPassword);
      db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(hashed, user.id);
      
      db.prepare(`
        INSERT INTO audit_logs (user_email, action, details)
        VALUES (?, 'change_password', 'User updated account password')
      `).run(user.email);
    }

    // Handle user profile name update
    if (data.name) {
      db.prepare('UPDATE users SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(data.name, user.id);
    }

    // Handle settings key/value updates
    if (data.settings && typeof data.settings === 'object') {
      const updateSetting = db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
      `);

      for (const [key, value] of Object.entries(data.settings)) {
        updateSetting.run(key, String(value));
      }
    }

    return NextResponse.json({ success: true, message: 'Settings updated successfully' });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to update settings' }, { status: 500 });
  }
}
