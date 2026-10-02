import { NextResponse } from 'next/server';
import { scanVpsProcesses } from '@/lib/process-scanner';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const data = await scanVpsProcesses();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to scan processes' }, { status: 500 });
  }
}
