import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createRegistrationOptionsForUser } from '@/lib/passkey';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const options = await createRegistrationOptionsForUser(user, request);
    return NextResponse.json({ options });
  } catch (error) {
    console.error('Passkey register options error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate registration options' },
      { status: 500 }
    );
  }
}
