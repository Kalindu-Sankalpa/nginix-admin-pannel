import { NextResponse } from 'next/server';
import { testNginxConfig } from '@/lib/nginx-service';
import { getSessionUser } from '@/lib/auth';

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const result = await testNginxConfig();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ success: false, output: error.message }, { status: 500 });
  }
}
