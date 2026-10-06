import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    const passkeys = db
      .prepare(`
        SELECT id, credential_id, device_name, transports, created_at, last_used_at 
        FROM passkeys 
        WHERE user_id = ? 
        ORDER BY created_at DESC
      `)
      .all(user.id);

    return NextResponse.json({ passkeys });
  } catch (error) {
    console.error('List passkeys error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to list passkeys' },
      { status: 500 }
    );
  }
}
