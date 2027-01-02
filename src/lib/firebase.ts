import { initializeApp } from 'firebase/app';
import {
  type Auth,
  type AuthProvider,
  onAuthStateChanged,
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  type UserCredential,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
let storagePromise: Promise<FirebaseStorage> | null = null;
export function getStorageInstance(): Promise<FirebaseStorage> {
  if (!storagePromise) {
    storagePromise = import('firebase/storage').then(({ getStorage }) => {
      const instance = getStorage(app);
      instance.maxUploadRetryTime = 2500;
      instance.maxOperationRetryTime = 2500;
      return instance;
    });
  }
  return storagePromise;
}
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

type AndroidWindow = Window & {
  SafqahAndroid?: { googleSignIn: () => void; setUser?: (idToken: string) => void };
  onSafqahGoogle?: (idToken: string | null, error: string | null) => void;
};

/** Inside the Android app use the native account picker, elsewhere the popup. */
export function googleSignIn(authInstance: Auth, provider: AuthProvider): Promise<UserCredential> {
  const w = window as AndroidWindow;
  const bridge = w.SafqahAndroid;
  if (!bridge) return signInWithPopup(authInstance, provider);

  return new Promise((resolve, reject) => {
    w.onSafqahGoogle = (idToken, error) => {
      w.onSafqahGoogle = undefined;
      if (!idToken) {
        const code = error === 'cancelled' ? 'auth/popup-closed-by-user' : 'auth/internal-error';
        reject(Object.assign(new Error(error || code), { code }));
        return;
      }
      signInWithCredential(authInstance, GoogleAuthProvider.credential(idToken)).then(resolve, reject);
    };
    bridge.googleSignIn();
  });
}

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

/** Matches firestore.rules isBootstrappedAdmin(): requires verified email in the bootstrapped allowlist. */
export function isVerifiedBootstrappedAdmin(
  user?: { email?: string | null; emailVerified?: boolean | null } | null
): boolean {
  return Boolean(user?.emailVerified) && isBootstrappedAdminEmail(user?.email);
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

// ربط موبايل التطبيق بالمستخدم عشان إشعارات الطلبات توصله
onAuthStateChanged(auth, async (user) => {
  const bridge = (window as AndroidWindow).SafqahAndroid;
  if (bridge?.setUser) bridge.setUser(user ? await user.getIdToken() : '');
});

export async function notifyOrder(orderId: string): Promise<void> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return;
    await fetch('https://safqah-push.rahaal712.workers.dev/order', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ orderId }),
    });
  } catch {
    // فشل الإشعار ما يأثرش على الطلب
  }
}
