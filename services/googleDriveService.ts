import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User, 
  signOut 
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase App once
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// All Google Drive scopes configured for the applet
export const GOOGLE_DRIVE_SCOPES = [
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
  'https://www.googleapis.com/auth/drive.scripts'
];

// All Gmail scopes configured for the applet
export const GMAIL_SCOPES = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing'
];

// Combined Workspace scopes
export const WORKSPACE_SCOPES = [
  ...GOOGLE_DRIVE_SCOPES,
  ...GMAIL_SCOPES
];

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach(scope => {
  provider.addScope(scope);
});
provider.setCustomParameters({
  prompt: 'select_account'
});

// Flag to indicate if we are in the middle of a sign-in flow
let isSigningIn = false;
// IN-MEMORY CACHE ONLY for the access token (Never stored in localStorage)
let cachedAccessToken: string | null = null;

export const initDriveAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // If user is logged into firebase session but access token in memory is gone,
        // trigger sign in to refresh access token
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive access token not received from Google Authentication');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Google Sign-In Error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const googleSignOut = async (): Promise<void> => {
  await signOut(auth);
  cachedAccessToken = null;
};

// --- Google Drive File Types & Interfaces ---

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  iconLink?: string;
  thumbnailLink?: string;
  webViewLink?: string;
  webContentLink?: string;
  modifiedTime?: string;
  createdTime?: string;
  owners?: Array<{
    displayName: string;
    emailAddress: string;
    photoLink?: string;
  }>;
  starred?: boolean;
  shared?: boolean;
  trashed?: boolean;
}

export interface DriveFileListResponse {
  files: DriveFileItem[];
  nextPageToken?: string;
}

/**
 * List files from user's Google Drive
 */
export async function listDriveFiles(params?: {
  query?: string;
  pageSize?: number;
  pageToken?: string;
  orderBy?: string;
  folderId?: string;
}): Promise<DriveFileListResponse> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Google Drive authorization required. Please sign in with Google.');
  }

  let q = "trashed = false";
  if (params?.folderId) {
    q += ` and '${params.folderId}' in parents`;
  }
  if (params?.query && params.query.trim()) {
    const escapedQuery = params.query.replace(/'/g, "\\'");
    q += ` and (name contains '${escapedQuery}' or fullText contains '${escapedQuery}')`;
  }

  const queryParams = new URLSearchParams({
    q,
    pageSize: String(params?.pageSize || 30),
    fields: 'nextPageToken,files(id,name,mimeType,size,iconLink,thumbnailLink,webViewLink,webContentLink,modifiedTime,createdTime,owners,starred,shared,trashed)',
    orderBy: params?.orderBy || 'modifiedTime desc',
  });

  if (params?.pageToken) {
    queryParams.set('pageToken', params.pageToken);
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${queryParams.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to fetch Google Drive files: ${res.statusText}`);
  }

  return await res.json();
}

/**
 * Get file content (text or preview)
 */
export async function getDriveFileText(fileId: string, mimeType: string): Promise<string> {
  const token = await getAccessToken();
  if (!token) throw new Error('Not authorized with Google Drive');

  // Google Docs export as text
  if (mimeType === 'application/vnd.google-apps.document') {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Failed to export Google Doc');
    return await res.text();
  }

  // Regular text/json/markdown file
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error('Failed to read file content');
  return await res.text();
}

/**
 * Create a new text file or backup in Google Drive
 */
export async function createDriveTextFile(options: {
  name: string;
  content: string;
  mimeType?: string;
  description?: string;
}): Promise<DriveFileItem> {
  const token = await getAccessToken();
  if (!token) throw new Error('Not authorized with Google Drive');

  const metadata = {
    name: options.name,
    mimeType: options.mimeType || 'text/plain',
    description: options.description || 'Created via URFI AI Assistant',
  };

  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    `Content-Type: ${options.mimeType || 'text/plain'}; charset=UTF-8\r\n\r\n` +
    options.content +
    closeDelimiter;

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,modifiedTime', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartRequestBody,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to create file in Google Drive: ${res.statusText}`);
  }

  return await res.json();
}

/**
 * Upload binary file to Google Drive
 */
export async function uploadDriveFile(file: File): Promise<DriveFileItem> {
  const token = await getAccessToken();
  if (!token) throw new Error('Not authorized with Google Drive');

  const metadata = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    description: 'Uploaded via URFI AI Assistant',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,modifiedTime', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to upload file to Google Drive`);
  }

  return await res.json();
}

/**
 * Delete a file from Google Drive
 * CAUTION: Caller MUST show an explicit confirmation dialog before calling this!
 */
export async function deleteDriveFile(fileId: string): Promise<boolean> {
  const token = await getAccessToken();
  if (!token) throw new Error('Not authorized with Google Drive');

  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to delete file from Google Drive`);
  }

  return true;
}

/**
 * Helper to format bytes into readable sizes (KB, MB, GB)
 */
export function formatBytes(bytes?: string | number, decimals = 1): string {
  if (!bytes) return '0 B';
  const num = typeof bytes === 'string' ? parseInt(bytes, 10) : bytes;
  if (isNaN(num) || num === 0) return '0 B';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(num) / Math.log(k));

  return `${parseFloat((num / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/**
 * Helper to get clean human icon label & color for mimeTypes
 */
export function getMimeTypeDetails(mimeType: string) {
  if (mimeType.includes('folder')) {
    return { label: 'Folder', color: 'text-amber-400', bg: 'bg-amber-500/10' };
  }
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType.includes('csv')) {
    return { label: 'Sheets', color: 'text-emerald-400', bg: 'bg-emerald-500/10' };
  }
  if (mimeType.includes('document') || mimeType.includes('word')) {
    return { label: 'Docs', color: 'text-blue-400', bg: 'bg-blue-500/10' };
  }
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) {
    return { label: 'Slides', color: 'text-orange-400', bg: 'bg-orange-500/10' };
  }
  if (mimeType.includes('pdf')) {
    return { label: 'PDF', color: 'text-rose-400', bg: 'bg-rose-500/10' };
  }
  if (mimeType.includes('image')) {
    return { label: 'Image', color: 'text-purple-400', bg: 'bg-purple-500/10' };
  }
  if (mimeType.includes('audio')) {
    return { label: 'Audio', color: 'text-cyan-400', bg: 'bg-cyan-500/10' };
  }
  if (mimeType.includes('video')) {
    return { label: 'Video', color: 'text-pink-400', bg: 'bg-pink-500/10' };
  }
  if (mimeType.includes('json') || mimeType.includes('javascript') || mimeType.includes('typescript')) {
    return { label: 'Code', color: 'text-yellow-400', bg: 'bg-yellow-500/10' };
  }
  return { label: 'File', color: 'text-slate-400', bg: 'bg-slate-500/10' };
}
