import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function DELETE(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const passkeyId = params.id;
    const db = getDb();

    // Verify ownership
    const passkey = db
      .prepare('SELECT id, device_name FROM passkeys WHERE id = ? AND user_id = ?')
      .get(passkeyId, user.id);

    if (!passkey) {
      return NextResponse.json({ error: 'Passkey not found' }, { status: 404 });
    }

    db.prepare('DELETE FROM passkeys WHERE id = ?').run(passkey.id);

    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'passkey_delete', ?)
    `).run(user.email, `Removed Passkey: ${passkey.device_name}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete passkey error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete passkey' },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const passkeyId = params.id;
    const { deviceName } = await request.json();

    if (!deviceName || !deviceName.trim()) {
      return NextResponse.json({ error: 'Device name cannot be blank' }, { status: 400 });
    }

    const db = getDb();
    const passkey = db
      .prepare('SELECT id FROM passkeys WHERE id = ? AND user_id = ?')
      .get(passkeyId, user.id);

    if (!passkey) {
      return NextResponse.json({ error: 'Passkey not found' }, { status: 404 });
    }

    db.prepare('UPDATE passkeys SET device_name = ? WHERE id = ?').run(
      deviceName.trim(),
      passkey.id
    );

    return NextResponse.json({ success: true, deviceName: deviceName.trim() });
  } catch (error) {
    console.error('Rename passkey error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update passkey name' },
      { status: 500 }
    );
  }
}
