import { NextResponse } from 'next/server';
import { reloadNginx } from '@/lib/nginx-service';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const result = await reloadNginx();
    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'reload_nginx', 'Triggered graceful Nginx zero-downtime reload')
    `).run(user.email);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
