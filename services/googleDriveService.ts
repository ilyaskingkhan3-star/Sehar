import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

// In-memory token cache only (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedUser: User | null = auth.currentUser;

type AuthListener = (state: { user: User | null; hasToken: boolean }) => void;
const authListeners = new Set<AuthListener>();

function notifyAuthListeners() {
  const snapshot = { user: cachedUser, hasToken: Boolean(cachedAccessToken) };
  authListeners.forEach((fn) => fn(snapshot));
}

export function subscribeDriveAuth(listener: AuthListener): () => void {
  authListeners.add(listener);
  listener({ user: cachedUser, hasToken: Boolean(cachedAccessToken) });
  return () => {
    authListeners.delete(listener);
  };
}

export const initDriveAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    cachedUser = user;
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
    notifyAuthListeners();
  });
};

export const googleDriveSignIn = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive access token nahi mil saka. Dobara koshish karein.');
    }
    cachedUser = result.user;
    cachedAccessToken = credential.accessToken;
    notifyAuthListeners();
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getDriveAccessToken = (): string | null => cachedAccessToken;
export const getDriveCurrentUser = (): User | null => cachedUser;

export const googleDriveLogout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  cachedUser = null;
  notifyAuthListeners();
};

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  starred?: boolean;
  parents?: string[];
}

export function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function requireToken(): Promise<string> {
  if (!cachedAccessToken) {
    throw new Error('AUTH_REQUIRED');
  }
  return cachedAccessToken;
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await requireToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedAccessToken = null;
    notifyAuthListeners();
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    let msg = `Google Drive API error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        msg = errJson.error.message;
      }
    } catch {}
    throw new Error(msg);
  }
  return res;
}

export async function listDriveFiles(options: {
  query?: string;
  folderId?: string;
  mimeFilter?: 'all' | 'folders' | 'docs' | 'backups';
  pageSize?: number;
} = {}): Promise<DriveFileItem[]> {
  const clauses = ['trashed = false'];
  if (options.folderId) {
    clauses.push(`'${options.folderId.replace(/'/g, "\\'")}' in parents`);
  }
  if (options.query?.trim()) {
    const safeQ = options.query.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${safeQ}'`);
  }
  if (options.mimeFilter === 'folders') {
    clauses.push(`mimeType = 'application/vnd.google-apps.folder'`);
  } else if (options.mimeFilter === 'docs') {
    clauses.push(
      `(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/vnd.google-apps.presentation' or mimeType = 'text/plain' or mimeType = 'application/pdf')`
    );
  } else if (options.mimeFilter === 'backups') {
    clauses.push(`(name contains 'urfi-backup' or mimeType = 'application/json')`);
  }

  const params = new URLSearchParams({
    pageSize: String(options.pageSize ?? 40),
    orderBy: 'folder,modifiedTime desc',
    q: clauses.join(' and '),
    fields:
      'files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,starred,parents)',
  });

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`
  );
  const data = await res.json();
  return Array.isArray(data?.files) ? data.files : [];
}

export async function readDriveFileText(
  fileId: string,
  mimeType: string
): Promise<{ text: string; isEditable: boolean }> {
  const safeId = encodeURIComponent(fileId);
  if (mimeType === 'application/vnd.google-apps.document') {
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${safeId}/export?mimeType=text/plain`
    );
    return { text: await res.text(), isEditable: false };
  }
  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${safeId}/export?mimeType=text/csv`
    );
    return { text: await res.text(), isEditable: false };
  }
  if (mimeType === 'application/vnd.google-apps.presentation') {
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${safeId}/export?mimeType=text/plain`
    );
    return { text: await res.text(), isEditable: false };
  }

  const isTextLike =
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    mimeType === 'application/javascript' ||
    mimeType === 'application/xml';

  if (!isTextLike) {
    throw new Error(
      `Yeh file format (${mimeType}) seedha text preview mein nahi khul sakta. "Open in Drive" par click karein.`
    );
  }

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${safeId}?alt=media`
  );
  const text = await res.text();
  return { text: text.slice(0, 150000), isEditable: true };
}

export async function uploadTextFileToDrive(params: {
  name: string;
  content: string;
  mimeType?: string;
  parentId?: string;
}): Promise<DriveFileItem> {
  const mimeType = params.mimeType || 'text/plain';
  const metadata: Record<string, any> = {
    name: params.name.trim() || 'untitled.txt',
    mimeType,
  };
  if (params.parentId) {
    metadata.parents = [params.parentId];
  }

  const boundary = `urfi_drive_${Date.now()}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${params.content}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return res.json();
}

export async function uploadBlobToDrive(params: {
  file: File;
  parentId?: string;
}): Promise<DriveFileItem> {
  const metadata: Record<string, any> = {
    name: params.file.name,
  };
  if (params.parentId) {
    metadata.parents = [params.parentId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', params.file);

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      body: form,
    }
  );
  return res.json();
}

export async function createDriveFolder(
  name: string,
  parentId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, any> = {
    name: name.trim() || 'New Folder',
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    }
  );
  return res.json();
}

export async function updateDriveFileContent(
  fileId: string,
  content: string,
  mimeType = 'text/plain'
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      fileId
    )}?uploadType=media&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': mimeType },
      body: content,
    }
  );
  return res.json();
}

export async function renameDriveFile(
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
  return res.json();
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
    }
  );
}
