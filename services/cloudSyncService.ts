import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '../src/lib/firebase';
import { Alarm, Note, Task } from '../types';

export interface CloudWorkspacePayload {
  notes: Note[];
  tasks: Task[];
  alarms: Alarm[];
}

export async function fetchCloudWorkspace(user: User): Promise<CloudWorkspacePayload | null> {
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/db/workspace', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      notes: Array.isArray(data.notes) ? data.notes : [],
      tasks: Array.isArray(data.tasks) ? data.tasks : [],
      alarms: Array.isArray(data.alarms) ? data.alarms : [],
    };
  } catch {
    return null;
  }
}

export async function syncCloudWorkspace(payload: Partial<CloudWorkspacePayload>): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const token = await user.getIdToken();
    await fetch('/api/db/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Silent background sync failure must not interrupt offline/UI flow
  }
}

export function subscribeSilentCloudSync(
  onWorkspaceLoaded: (data: CloudWorkspacePayload) => void
): () => void {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    const remote = await fetchCloudWorkspace(user);
    if (remote) {
      onWorkspaceLoaded(remote);
    }
  });
}
