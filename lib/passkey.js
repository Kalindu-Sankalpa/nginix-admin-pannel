import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { getDb } from './db';

/**
 * Derives RP name, RP ID, and origin from the incoming Next.js request.
 */
export function getRPConfig(request) {
  const hostHeader = request.headers.get('host') || 'localhost:3005';
  const proto =
    request.headers.get('x-forwarded-proto') ||
    (hostHeader.includes('localhost') || hostHeader.includes('127.0.0.1') ? 'http' : 'https');
  const hostname = hostHeader.split(':')[0];
  const origin = `${proto}://${hostHeader}`;

  return {
    rpName: 'NginxPulse Admin',
    rpID: hostname,
    origin,
  };
}

/**
 * Housekeeping: Cleans up challenges older than 5 minutes
 */
export function cleanExpiredChallenges() {
  const db = getDb();
  db.prepare(`
    DELETE FROM passkey_challenges 
    WHERE datetime(created_at, '+5 minutes') < datetime('now')
  `).run();
}

/**
 * Creates WebAuthn registration options for a logged-in user
 */
export async function createRegistrationOptionsForUser(user, request) {
  cleanExpiredChallenges();
  const db = getDb();
  const { rpName, rpID } = getRPConfig(request);

  // Fetch already registered passkeys to prevent re-registering the same authenticator
  const existingPasskeys = db
    .prepare('SELECT credential_id, transports FROM passkeys WHERE user_id = ?')
    .all(user.id);

  const excludeCredentials = existingPasskeys.map((p) => ({
    id: p.credential_id,
    transports: p.transports ? JSON.parse(p.transports) : undefined,
  }));

  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userID: new TextEncoder().encode(`user_${user.id}`),
    userName: user.email,
    userDisplayName: user.name || user.email,
    attestationType: 'none',
    excludeCredentials,
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
  });

  // Store ephemeral challenge
  db.prepare(`
    INSERT INTO passkey_challenges (challenge, user_id, type)
    VALUES (?, ?, 'registration')
  `).run(options.challenge, user.id);

  return options;
}

/**
 * Verifies WebAuthn registration response and persists the credential
 */
export async function verifyUserRegistration(user, response, request, deviceName = 'Biometric Device') {
  cleanExpiredChallenges();
  const db = getDb();
  const { rpID, origin } = getRPConfig(request);

  // Retrieve matching registration challenge (exact challenge matching via clientDataJSON prevents race conditions)
  let targetChallenge = null;
  try {
    if (response?.response?.clientDataJSON) {
      const parsedClientData = JSON.parse(
        Buffer.from(response.response.clientDataJSON, 'base64url').toString('utf8')
      );
      if (parsedClientData.challenge) {
        targetChallenge = parsedClientData.challenge;
      }
    }
  } catch (e) {}

  let challengeRow = null;
  if (targetChallenge) {
    challengeRow = db
      .prepare(`
        SELECT id, challenge FROM passkey_challenges 
        WHERE challenge = ? AND user_id = ? AND type = 'registration'
      `)
      .get(targetChallenge, user.id);
  }

  if (!challengeRow) {
    challengeRow = db
      .prepare(`
        SELECT id, challenge FROM passkey_challenges 
        WHERE user_id = ? AND type = 'registration'
        ORDER BY id DESC LIMIT 1
      `)
      .get(user.id);
  }

  if (!challengeRow) {
    throw new Error('Registration challenge expired or not found. Please try again.');
  }

  // Delete used challenge
  db.prepare('DELETE FROM passkey_challenges WHERE id = ?').run(challengeRow.id);

  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge: challengeRow.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: false,
  });

  if (!verification.verified || !verification.registrationInfo) {
    throw new Error('WebAuthn registration verification failed.');
  }

  const { credential, aaguid } = verification.registrationInfo;
  const publicKeyBase64 = Buffer.from(credential.publicKey).toString('base64url');
  const transportsJson = JSON.stringify(credential.transports || response.response?.transports || ['internal']);

  // Persist passkey in database
  db.prepare(`
    INSERT INTO passkeys (user_id, credential_id, public_key, counter, device_name, transports, aaguid)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id,
    credential.id,
    publicKeyBase64,
    credential.counter,
    deviceName || 'Biometric Device',
    transportsJson,
    aaguid || null
  );

  return { verified: true, credentialId: credential.id };
}

/**
 * Creates WebAuthn authentication options for sign-in
 */
export async function createAuthenticationOptionsForLogin(request, email = null) {
  cleanExpiredChallenges();
  const db = getDb();
  const { rpID } = getRPConfig(request);

  let allowCredentials = undefined;
  let targetUserId = null;

  if (email) {
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (user) {
      targetUserId = user.id;
      const passkeys = db
        .prepare('SELECT credential_id, transports FROM passkeys WHERE user_id = ?')
        .all(user.id);

      if (passkeys.length > 0) {
        allowCredentials = passkeys.map((p) => ({
          id: p.credential_id,
          transports: p.transports ? JSON.parse(p.transports) : undefined,
        }));
      }
    }
  }

  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials,
    userVerification: 'preferred',
  });

  // Store challenge
  db.prepare(`
    INSERT INTO passkey_challenges (challenge, user_id, type)
    VALUES (?, ?, 'authentication')
  `).run(options.challenge, targetUserId);

  return options;
}

/**
 * Verifies WebAuthn assertion response during sign-in
 */
export async function verifyUserAuthentication(response, request) {
  cleanExpiredChallenges();
  const db = getDb();
  const { rpID, origin } = getRPConfig(request);

  // Find passkey record by credential ID
  const passkey = db
    .prepare('SELECT * FROM passkeys WHERE credential_id = ?')
    .get(response.id);

  if (!passkey) {
    return {
      verified: false,
      notFound: true,
      error: 'Passkey not recognized by this server.',
    };
  }

  // Retrieve matching authentication challenge (exact challenge matching prevents tab & user race conditions)
  let targetChallenge = null;
  try {
    if (response?.response?.clientDataJSON) {
      const parsedClientData = JSON.parse(
        Buffer.from(response.response.clientDataJSON, 'base64url').toString('utf8')
      );
      if (parsedClientData.challenge) {
        targetChallenge = parsedClientData.challenge;
      }
    }
  } catch (e) {}

  let challengeRow = null;
  if (targetChallenge) {
    challengeRow = db
      .prepare(`
        SELECT id, challenge FROM passkey_challenges 
        WHERE challenge = ? AND type = 'authentication'
      `)
      .get(targetChallenge);
  }

  if (!challengeRow) {
    challengeRow = db
      .prepare(`
        SELECT id, challenge FROM passkey_challenges 
        WHERE type = 'authentication'
        ORDER BY id DESC LIMIT 1
      `)
      .get();
  }

  if (!challengeRow) {
    throw new Error('Authentication challenge expired. Please retry.');
  }

  // Delete used challenge
  db.prepare('DELETE FROM passkey_challenges WHERE id = ?').run(challengeRow.id);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(passkey.user_id);
  if (!user) {
    throw new Error('User associated with this passkey no longer exists.');
  }

  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challengeRow.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: passkey.credential_id,
      publicKey: Buffer.from(passkey.public_key, 'base64url'),
      counter: passkey.counter,
      transports: passkey.transports ? JSON.parse(passkey.transports) : undefined,
    },
    requireUserVerification: false,
  });

  if (!verification.verified) {
    throw new Error('Passkey signature verification failed.');
  }

  // Update counter and last_used_at
  db.prepare(`
    UPDATE passkeys 
    SET counter = ?, last_used_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(verification.authenticationInfo.newCounter, passkey.id);

  return { verified: true, user };
}
