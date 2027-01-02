import { getGoogleAccessToken } from './auth.ts';
import { Env, WorkerHttpError } from './types.ts';

export type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export interface FirestoreRawDoc {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export interface DecodedDoc<T = Record<string, unknown>> {
  id: string;
  path: string;
  name: string;
  updateTime?: string;
  data: T;
}

export interface FirestoreWrite {
  update?: {
    name: string;
    fields: Record<string, FirestoreValue>;
  };
  delete?: string;
  updateMask?: { fieldPaths: string[] };
  currentDocument?: {
    exists?: boolean;
    updateTime?: string;
  };
  updateTransforms?: Array<{
    fieldPath: string;
    setToServerValue?: 'REQUEST_TIME';
    increment?: FirestoreValue;
  }>;
}

export const SERVER_TIMESTAMP_SENTINEL = { __safqahServerTimestamp: true } as const;
export const DELETE_FIELD_SENTINEL = { __safqahDeleteField: true } as const;

export function isServerTimestamp(v: unknown): boolean {
  return Boolean(v && typeof v === 'object' && '__safqahServerTimestamp' in (v as Record<string, unknown>));
}

export function isDeleteField(v: unknown): boolean {
  return Boolean(v && typeof v === 'object' && '__safqahDeleteField' in (v as Record<string, unknown>));
}

export function toFirestoreValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return { doubleValue: 0 };
    if (Number.isInteger(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined || isDeleteField(v) || isServerTimestamp(v)) continue;
      fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function fromFirestoreValue(value: FirestoreValue | undefined): unknown {
  if (!value) return undefined;
  if ('nullValue' in value) return null;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('timestampValue' in value) return value.timestampValue;
  if ('stringValue' in value) return value.stringValue;
  if ('arrayValue' in value) {
    return (value.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in value) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function decodeDoc<T = Record<string, unknown>>(
  raw: FirestoreRawDoc,
  documentsRoot: string
): DecodedDoc<T> {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw.fields || {})) {
    data[k] = fromFirestoreValue(v);
  }
  const relPath = raw.name.startsWith(`${documentsRoot}/`)
    ? raw.name.slice(documentsRoot.length + 1)
    : raw.name;
  const segments = relPath.split('/');
  const id = segments[segments.length - 1] || '';
  return {
    id,
    path: relPath,
    name: raw.name,
    updateTime: raw.updateTime,
    data: data as T,
  };
}

export function encodeFieldsAndTransforms(data: Record<string, unknown>): {
  fields: Record<string, FirestoreValue>;
  transforms: Array<{ fieldPath: string; setToServerValue: 'REQUEST_TIME' }>;
  fieldPaths: string[];
} {
  const fields: Record<string, FirestoreValue> = {};
  const transforms: Array<{ fieldPath: string; setToServerValue: 'REQUEST_TIME' }> = [];
  const fieldPaths: string[] = [];

  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    fieldPaths.push(k);
    if (isDeleteField(v)) {
      continue;
    }
    if (isServerTimestamp(v)) {
      transforms.push({ fieldPath: k, setToServerValue: 'REQUEST_TIME' });
      continue;
    }
    fields[k] = toFirestoreValue(v);
  }

  return { fields, transforms, fieldPaths };
}

export interface FirestoreClient {
  readonly documentsRoot: string;
  docName(path: string): string;
  getDoc<T = Record<string, unknown>>(path: string, tx?: string): Promise<DecodedDoc<T> | null>;
  batchGet<T = Record<string, unknown>>(
    paths: string[],
    tx?: string
  ): Promise<Map<string, DecodedDoc<T> | null>>;
  runQuery<T = Record<string, unknown>>(
    structuredQuery: Record<string, unknown>,
    tx?: string
  ): Promise<DecodedDoc<T>[]>;
  setDoc(path: string, data: Record<string, unknown>, opts?: { exists?: boolean }): Promise<void>;
  updateDoc(path: string, data: Record<string, unknown>, opts?: { updateTime?: string }): Promise<void>;
  deleteDoc(path: string): Promise<void>;
  runTransaction<R>(fn: (tx: FirestoreTx) => Promise<R>, maxAttempts?: number): Promise<R>;
}

export interface FirestoreTx {
  readonly id: string;
  getDoc<T = Record<string, unknown>>(path: string): Promise<DecodedDoc<T> | null>;
  batchGet<T = Record<string, unknown>>(paths: string[]): Promise<Map<string, DecodedDoc<T> | null>>;
  runQuery<T = Record<string, unknown>>(
    structuredQuery: Record<string, unknown>
  ): Promise<DecodedDoc<T>[]>;
  set(path: string, data: Record<string, unknown>, opts?: { exists?: boolean }): void;
  update(path: string, data: Record<string, unknown>, opts?: { updateTime?: string }): void;
  delete(path: string): void;
}

function buildUpdateWrite(
  name: string,
  data: Record<string, unknown>,
  isFullSet: boolean,
  currentDocument?: { exists?: boolean; updateTime?: string }
): FirestoreWrite {
  const { fields, transforms, fieldPaths } = encodeFieldsAndTransforms(data);
  const write: FirestoreWrite = {
    update: { name, fields },
  };
  if (!isFullSet) {
    write.updateMask = { fieldPaths };
  }
  if (transforms.length > 0) {
    write.updateTransforms = transforms;
  }
  if (currentDocument) {
    write.currentDocument = currentDocument;
  }
  return write;
}

export function createFirestoreClient(
  env: Env,
  fetchImpl: typeof fetch = fetch
): FirestoreClient {
  const projectId = env.FIREBASE_PROJECT_ID;
  const dbId = env.FIREBASE_DATABASE_ID || '(default)';
  const documentsRoot = `projects/${projectId}/databases/${dbId}/documents`;
  const baseUrl = `https://firestore.googleapis.com/v1/${documentsRoot}`;

  async function apiFetch(url: string, init: RequestInit): Promise<Response> {
    const token = await getGoogleAccessToken(env, fetchImpl);
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetchImpl(url, { ...init, headers });
  }

  function docName(path: string): string {
    const clean = path.replace(/^\/+/, '');
    return `${documentsRoot}/${clean}`;
  }

  async function getDoc<T = Record<string, unknown>>(
    path: string,
    tx?: string
  ): Promise<DecodedDoc<T> | null> {
    const clean = path.replace(/^\/+/, '');
    const qs = tx ? `?transaction=${encodeURIComponent(tx)}` : '';
    const res = await apiFetch(`${baseUrl}/${clean}${qs}`, { method: 'GET' });
    if (res.status === 404) return null;
    if (!res.ok) {
      const txt = await res.text();
      throw new WorkerHttpError(
        500,
        'firestore_read_failed',
        `Firestore read failed (${res.status}): ${txt.slice(0, 200)}`,
        'تعذر قراءة البيانات من قاعدة البيانات.'
      );
    }
    const raw = (await res.json()) as FirestoreRawDoc;
    return decodeDoc<T>(raw, documentsRoot);
  }

  async function batchGet<T = Record<string, unknown>>(
    paths: string[],
    tx?: string
  ): Promise<Map<string, DecodedDoc<T> | null>> {
    const out = new Map<string, DecodedDoc<T> | null>();
    const unique = Array.from(new Set(paths.map((p) => p.replace(/^\/+/, '')).filter(Boolean)));
    if (unique.length === 0) return out;

    const body: Record<string, unknown> = {
      documents: unique.map((p) => docName(p)),
    };
    if (tx) body.transaction = tx;

    const res = await apiFetch(`${baseUrl}:batchGet`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new WorkerHttpError(
        500,
        'firestore_batch_get_failed',
        `Firestore batchGet failed (${res.status}): ${txt.slice(0, 200)}`,
        'تعذر قراءة المنتجات من قاعدة البيانات.'
      );
    }
    const rows = (await res.json()) as Array<{ found?: FirestoreRawDoc; missing?: string }>;
    for (const row of rows) {
      if (row.found) {
        const decoded = decodeDoc<T>(row.found, documentsRoot);
        out.set(decoded.path, decoded);
      } else if (row.missing) {
        const rel = row.missing.startsWith(`${documentsRoot}/`)
          ? row.missing.slice(documentsRoot.length + 1)
          : row.missing;
        out.set(rel, null);
      }
    }
    return out;
  }

  async function runQuery<T = Record<string, unknown>>(
    structuredQuery: Record<string, unknown>,
    tx?: string
  ): Promise<DecodedDoc<T>[]> {
    const body: Record<string, unknown> = { structuredQuery };
    if (tx) body.transaction = tx;

    const res = await apiFetch(`${baseUrl}:runQuery`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new WorkerHttpError(
        500,
        'firestore_query_failed',
        `Firestore query failed (${res.status}): ${txt.slice(0, 200)}`,
        'تعذر تنفيذ الاستعلام على قاعدة البيانات.'
      );
    }
    const rows = (await res.json()) as Array<{ document?: FirestoreRawDoc }>;
    const docs: DecodedDoc<T>[] = [];
    for (const row of rows) {
      if (row.document) {
        docs.push(decodeDoc<T>(row.document, documentsRoot));
      }
    }
    return docs;
  }

  async function commitWrites(writes: FirestoreWrite[], tx?: string): Promise<void> {
    const body: Record<string, unknown> = { writes };
    if (tx) body.transaction = tx;
    const res = await apiFetch(`${baseUrl}:commit`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text();
      if (res.status === 409 || txt.includes('"ABORTED"')) {
        const err = new Error('TRANSACTION_ABORTED');
        (err as Error & { isAborted?: boolean }).isAborted = true;
        throw err;
      }
      throw new WorkerHttpError(
        500,
        'firestore_commit_failed',
        `Firestore commit failed (${res.status}): ${txt.slice(0, 250)}`,
        'تعذر حفظ البيانات في قاعدة البيانات.'
      );
    }
  }

  async function runTransaction<R>(
    fn: (tx: FirestoreTx) => Promise<R>,
    maxAttempts = 5
  ): Promise<R> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const beginRes = await apiFetch(`${baseUrl}:beginTransaction`, {
        method: 'POST',
        body: JSON.stringify({ options: { readWrite: {} } }),
      });
      if (!beginRes.ok) {
        const txt = await beginRes.text();
        throw new WorkerHttpError(
          500,
          'firestore_begin_tx_failed',
          `Failed to begin transaction (${beginRes.status}): ${txt.slice(0, 200)}`,
          'تعذر بدء المعاملة في قاعدة البيانات.'
        );
      }
      const { transaction } = (await beginRes.json()) as { transaction: string };
      const writes: FirestoreWrite[] = [];

      const txHandle: FirestoreTx = {
        id: transaction,
        getDoc: (p) => getDoc(p, transaction),
        batchGet: (ps) => batchGet(ps, transaction),
        runQuery: (q) => runQuery(q, transaction),
        set: (p, data, opts) => {
          writes.push(
            buildUpdateWrite(
              docName(p),
              data,
              true,
              opts?.exists !== undefined ? { exists: opts.exists } : undefined
            )
          );
        },
        update: (p, data, opts) => {
          writes.push(
            buildUpdateWrite(
              docName(p),
              data,
              false,
              opts?.updateTime ? { updateTime: opts.updateTime } : { exists: true }
            )
          );
        },
        delete: (p) => {
          writes.push({ delete: docName(p) });
        },
      };

      try {
        const result = await fn(txHandle);
        if (writes.length > 0) {
          await commitWrites(writes, transaction);
        } else {
          await apiFetch(`${baseUrl}:rollback`, {
            method: 'POST',
            body: JSON.stringify({ transaction }),
          }).catch(() => {});
        }
        return result;
      } catch (err) {
        await apiFetch(`${baseUrl}:rollback`, {
          method: 'POST',
          body: JSON.stringify({ transaction }),
        }).catch(() => {});

        const isAborted =
          err instanceof Error && (err as Error & { isAborted?: boolean }).isAborted === true;
        if (isAborted && attempt < maxAttempts) {
          lastError = err;
          continue;
        }
        throw err;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new WorkerHttpError(
          409,
          'transaction_conflict',
          'Could not complete order due to concurrent updates. Please try again.',
          'حدث تعارض مؤقت أثناء حفظ الطلب. حاول مرة أخرى.'
        );
  }

  return {
    documentsRoot,
    docName,
    getDoc,
    batchGet,
    runQuery,
    setDoc: (p, data, opts) =>
      commitWrites([
        buildUpdateWrite(
          docName(p),
          data,
          true,
          opts?.exists !== undefined ? { exists: opts.exists } : undefined
        ),
      ]),
    updateDoc: (p, data, opts) =>
      commitWrites([
        buildUpdateWrite(
          docName(p),
          data,
          false,
          opts?.updateTime ? { updateTime: opts.updateTime } : { exists: true }
        ),
      ]),
    deleteDoc: (p) => commitWrites([{ delete: docName(p) }]),
    runTransaction,
  };
}
