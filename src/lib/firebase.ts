import { initializeApp } from 'firebase/app';
import { FacebookAuthProvider, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
storage.maxUploadRetryTime = 2500;
storage.maxOperationRetryTime = 2500;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('email');
facebookProvider.addScope('public_profile');
facebookProvider.setCustomParameters({ display: 'popup' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'mfeshmeny2@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'mfeshmeny2@gmail.com',
  'voar44@gmail.com',
  'cicadac03@gmail.com',
] as const;

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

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
  errorCode?: string;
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

export function extractFirebaseErrorDetails(error: unknown): {
  code: string;
  message: string;
  parsedInfo?: Partial<FirestoreErrorInfo>;
} {
  if (error && typeof error === 'object') {
    const rawCode = (error as { code?: unknown }).code;
    const rawMsg =
      error instanceof Error
        ? error.message
        : String((error as { message?: unknown }).message || error);

    if (typeof rawMsg === 'string' && rawMsg.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(rawMsg) as Partial<FirestoreErrorInfo>;
        return {
          code:
            (typeof parsed.errorCode === 'string' && parsed.errorCode) ||
            (typeof rawCode === 'string' ? rawCode : 'unknown'),
          message: parsed.error || rawMsg,
          parsedInfo: parsed,
        };
      } catch {
        // fall through
      }
    }

    return {
      code: typeof rawCode === 'string' ? rawCode : 'unknown',
      message: rawMsg,
    };
  }

  return {
    code: 'unknown',
    message: String(error),
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const rawCode =
    error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : undefined;

  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    ...(rawCode ? { errorCode: rawCode } : {}),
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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testConnection();
