import { NextResponse } from 'next/server';
import { createAuthenticationOptionsForLogin } from '@/lib/passkey';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    let email = null;
    try {
      const body = await request.json();
      if (body?.email) email = body.email;
    } catch (e) {
      // Body is optional
    }

    const options = await createAuthenticationOptionsForLogin(request, email);
    return NextResponse.json({ options });
  } catch (error) {
    console.error('Passkey auth options error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate authentication options' },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  // Support GET request for autofill / conditional get options
  try {
    const url = new URL(request.url);
    const email = url.searchParams.get('email');
    const options = await createAuthenticationOptionsForLogin(request, email);
    return NextResponse.json({ options });
  } catch (error) {
    console.error('Passkey auth options GET error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate authentication options' },
      { status: 500 }
    );
  }
}
