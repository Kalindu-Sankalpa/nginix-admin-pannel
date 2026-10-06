/**
 * Helper to check WebAuthn / Passkey capability in the current browser.
 */
export async function isPasskeySupported() {
  if (typeof window === 'undefined') return false;
  return !!(
    window.PublicKeyCredential &&
    typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  );
}

/**
 * Checks if platform authenticator (Touch ID, Face ID, Windows Hello, Android Biometrics) is available.
 */
export async function isPlatformAuthenticatorAvailable() {
  try {
    if (!await isPasskeySupported()) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (e) {
    return false;
  }
}

/**
 * Checks if conditional UI (Passkey autofill) is supported.
 */
export async function isConditionalGetSupported() {
  try {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
    if (PublicKeyCredential.getClientCapabilities) {
      const capabilities = await PublicKeyCredential.getClientCapabilities();
      return !!capabilities.conditionalGet;
    }
    if (PublicKeyCredential.isConditionalMediationAvailable) {
      return await PublicKeyCredential.isConditionalMediationAvailable();
    }
    return false;
  } catch (e) {
    return false;
  }
}

// Fallback base64URL decoders/encoders for older browsers
function base64UrlToBuffer(base64Url) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

/**
 * Safely parses creation options JSON into WebAuthn PublicKeyCredentialCreationOptions
 */
export function parseCreationOptions(optionsJSON) {
  if (typeof PublicKeyCredential !== 'undefined' && PublicKeyCredential.parseCreationOptionsFromJSON) {
    return PublicKeyCredential.parseCreationOptionsFromJSON(optionsJSON);
  }

  // Fallback parser
  const options = { ...optionsJSON };
  options.challenge = base64UrlToBuffer(options.challenge);
  options.user = {
    ...options.user,
    id: base64UrlToBuffer(options.user.id),
  };
  if (options.excludeCredentials) {
    options.excludeCredentials = options.excludeCredentials.map((c) => ({
      ...c,
      id: base64UrlToBuffer(c.id),
    }));
  }
  return options;
}

/**
 * Safely parses request options JSON into WebAuthn PublicKeyCredentialRequestOptions
 */
export function parseRequestOptions(optionsJSON) {
  if (typeof PublicKeyCredential !== 'undefined' && PublicKeyCredential.parseRequestOptionsFromJSON) {
    return PublicKeyCredential.parseRequestOptionsFromJSON(optionsJSON);
  }

  // Fallback parser
  const options = { ...optionsJSON };
  options.challenge = base64UrlToBuffer(options.challenge);
  if (options.allowCredentials) {
    options.allowCredentials = options.allowCredentials.map((c) => ({
      ...c,
      id: base64UrlToBuffer(c.id),
    }));
  }
  return options;
}

/**
 * Serializes WebAuthn credential into plain JSON for server verification
 */
export function serializeCredential(credential) {
  if (credential.toJSON) {
    return credential.toJSON();
  }

  const response = credential.response;
  const serialized = {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    response: {},
    clientExtensionResults: credential.getClientExtensionResults ? credential.getClientExtensionResults() : {},
    authenticatorAttachment: credential.authenticatorAttachment,
  };

  if ('attestationObject' in response) {
    serialized.response = {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      transports: response.getTransports ? response.getTransports() : [],
    };
  } else if ('authenticatorData' in response) {
    serialized.response = {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      authenticatorData: bufferToBase64Url(response.authenticatorData),
      signature: bufferToBase64Url(response.signature),
      userHandle: response.userHandle ? bufferToBase64Url(response.userHandle) : null,
    };
  }

  return serialized;
}
