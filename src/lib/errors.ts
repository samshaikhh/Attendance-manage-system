import { auth } from '../firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Wraps Firestore errors with structured auth and path context for clear
 * debugging of security rule denials and connectivity failures.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Extracts a friendly, human-readable message from either a structured
 * FirestoreErrorInfo error or a standard Error object.
 */
export function getReadableErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed.error) {
      if (parsed.error.toLowerCase().includes('quota exceeded')) {
        return 'Daily database quota has been reached. Please try again tomorrow after midnight Pacific.';
      }
      if (parsed.error.toLowerCase().includes('permission')) {
        return `Access denied for this action (${parsed.operationType ?? 'read/write'} on ${parsed.path ?? 'database'}). Verify your account role and Firestore rules.`;
      }
      return parsed.error;
    }
  } catch {
    // Plain error string; fall through.
  }

  if (raw.toLowerCase().includes('unauthorized-domain')) {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${hostname}" is not authorized for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (raw.toLowerCase().includes('popup-closed-by-user')) {
    return 'Sign-in window was closed before completing Google login.';
  }
  if (raw.toLowerCase().includes('popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (raw.toLowerCase().includes('quota exceeded')) {
    return 'Daily database quota has been reached. Please try again tomorrow after midnight Pacific.';
  }
  return raw;
}
