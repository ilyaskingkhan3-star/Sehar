import { and, desc, eq, inArray, notInArray } from 'drizzle-orm';
import { db } from './index.ts';
import { alarms, messages, notes, tasks, users } from './schema.ts';

export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  category: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
}

export interface TaskRecord {
  id: string;
  title: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  category?: string;
  dueDate?: string;
  createdAt: number;
}

export interface AlarmRecord {
  id: string;
  label: string;
  time: string;
  date: string;
  triggerAt: number;
  enabled: boolean;
  triggered?: boolean;
  createdAt: number;
}

export interface MessageRecord {
  id: string;
  role: 'user' | 'assistant' | 'jarvis';
  text: string;
  timestamp: number;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: email || `${uid}@firebase.local`,
        displayName: displayName || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email || `${uid}@firebase.local`,
          ...(displayName !== undefined ? { displayName } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to access user profile.', { cause: error });
  }
}

export async function getUserWorkspaceData(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const user = await getOrCreateUser(uid, email, displayName);

    const [userNotes, userTasks, userAlarms, userMessages] = await Promise.all([
      db
        .select()
        .from(notes)
        .where(eq(notes.userId, user.id))
        .orderBy(desc(notes.updatedAtMs)),
      db
        .select()
        .from(tasks)
        .where(eq(tasks.userId, user.id))
        .orderBy(desc(tasks.createdAtMs)),
      db
        .select()
        .from(alarms)
        .where(eq(alarms.userId, user.id))
        .orderBy(alarms.triggerAt),
      db
        .select()
        .from(messages)
        .where(eq(messages.userId, user.id))
        .orderBy(messages.timestampMs),
    ]);

    return {
      notes: userNotes.map((n) => ({
        id: n.clientId,
        title: n.title,
        content: n.content,
        category: n.category,
        pinned: n.pinned,
        createdAt: n.createdAtMs,
        updatedAt: n.updatedAtMs,
      })),
      tasks: userTasks.map((t) => ({
        id: t.clientId,
        title: t.title,
        completed: t.completed,
        priority: (t.priority as 'low' | 'medium' | 'high') || 'medium',
        category: t.category,
        dueDate: t.dueDate ?? undefined,
        createdAt: t.createdAtMs,
      })),
      alarms: userAlarms.map((a) => ({
        id: a.clientId,
        label: a.label,
        time: a.time,
        date: a.date,
        triggerAt: a.triggerAt,
        enabled: a.enabled,
        triggered: a.triggered,
        createdAt: a.createdAtMs,
      })),
      messages: userMessages.map((m) => ({
        id: m.clientId,
        role: m.role as 'user' | 'assistant' | 'jarvis',
        text: m.text,
        timestamp: m.timestampMs,
      })),
    };
  } catch (error) {
    console.error('Database workspace query failed:', error);
    throw new Error('Failed to load workspace data. Please try again later.', {
      cause: error,
    });
  }
}

export async function syncUserWorkspaceData(
  uid: string,
  email: string,
  payload: {
    notes?: NoteRecord[];
    tasks?: TaskRecord[];
    alarms?: AlarmRecord[];
    messages?: MessageRecord[];
  },
  displayName?: string
) {
  try {
    const user = await getOrCreateUser(uid, email, displayName);

    if (Array.isArray(payload.notes)) {
      const noteIds = payload.notes.map((n) => String(n.id)).filter(Boolean);
      if (noteIds.length > 0) {
        await db
          .delete(notes)
          .where(and(eq(notes.userId, user.id), notInArray(notes.clientId, noteIds)));
        for (const n of payload.notes) {
          await db
            .insert(notes)
            .values({
              clientId: String(n.id),
              userId: user.id,
              title: String(n.title || ''),
              content: String(n.content || ''),
              category: String(n.category || 'General'),
              pinned: Boolean(n.pinned),
              createdAtMs: Number(n.createdAt) || Date.now(),
              updatedAtMs: Number(n.updatedAt) || Date.now(),
            })
            .onConflictDoUpdate({
              target: [notes.userId, notes.clientId],
              set: {
                title: String(n.title || ''),
                content: String(n.content || ''),
                category: String(n.category || 'General'),
                pinned: Boolean(n.pinned),
                updatedAtMs: Number(n.updatedAt) || Date.now(),
              },
            });
        }
      } else {
        await db.delete(notes).where(eq(notes.userId, user.id));
      }
    }

    if (Array.isArray(payload.tasks)) {
      const taskIds = payload.tasks.map((t) => String(t.id)).filter(Boolean);
      if (taskIds.length > 0) {
        await db
          .delete(tasks)
          .where(and(eq(tasks.userId, user.id), notInArray(tasks.clientId, taskIds)));
        for (const t of payload.tasks) {
          await db
            .insert(tasks)
            .values({
              clientId: String(t.id),
              userId: user.id,
              title: String(t.title || ''),
              completed: Boolean(t.completed),
              priority: String(t.priority || 'medium'),
              category: String(t.category || 'Personal'),
              dueDate: t.dueDate ? String(t.dueDate) : null,
              createdAtMs: Number(t.createdAt) || Date.now(),
            })
            .onConflictDoUpdate({
              target: [tasks.userId, tasks.clientId],
              set: {
                title: String(t.title || ''),
                completed: Boolean(t.completed),
                priority: String(t.priority || 'medium'),
                category: String(t.category || 'Personal'),
                dueDate: t.dueDate ? String(t.dueDate) : null,
              },
            });
        }
      } else {
        await db.delete(tasks).where(eq(tasks.userId, user.id));
      }
    }

    if (Array.isArray(payload.alarms)) {
      const alarmIds = payload.alarms.map((a) => String(a.id)).filter(Boolean);
      if (alarmIds.length > 0) {
        await db
          .delete(alarms)
          .where(and(eq(alarms.userId, user.id), notInArray(alarms.clientId, alarmIds)));
        for (const a of payload.alarms) {
          await db
            .insert(alarms)
            .values({
              clientId: String(a.id),
              userId: user.id,
              label: String(a.label || 'Alarm'),
              time: String(a.time || '07:00'),
              date: String(a.date || ''),
              triggerAt: Number(a.triggerAt) || Date.now(),
              enabled: Boolean(a.enabled),
              triggered: Boolean(a.triggered),
              createdAtMs: Number(a.createdAt) || Date.now(),
            })
            .onConflictDoUpdate({
              target: [alarms.userId, alarms.clientId],
              set: {
                label: String(a.label || 'Alarm'),
                time: String(a.time || '07:00'),
                date: String(a.date || ''),
                triggerAt: Number(a.triggerAt) || Date.now(),
                enabled: Boolean(a.enabled),
                triggered: Boolean(a.triggered),
              },
            });
        }
      } else {
        await db.delete(alarms).where(eq(alarms.userId, user.id));
      }
    }

    if (Array.isArray(payload.messages) && payload.messages.length > 0) {
      const recent = payload.messages.slice(-100);
      for (const m of recent) {
        await db
          .insert(messages)
          .values({
            clientId: String(m.id),
            userId: user.id,
            role: String(m.role || 'user'),
            text: String(m.text || ''),
            timestampMs: Number(m.timestamp) || Date.now(),
          })
          .onConflictDoUpdate({
            target: [messages.userId, messages.clientId],
            set: {
              text: String(m.text || ''),
            },
          });
      }
    }

    return { ok: true };
  } catch (error) {
    console.error('Database workspace sync failed:', error);
    throw new Error('Failed to sync workspace data. Please try again later.', {
      cause: error,
    });
  }
}

export async function deleteUserItemsByClientIds(
  uid: string,
  email: string,
  tableType: 'notes' | 'tasks' | 'alarms',
  clientIds: string[]
) {
  try {
    if (!clientIds.length) return { deleted: 0 };
    const user = await getOrCreateUser(uid, email);

    if (tableType === 'notes') {
      await db
        .delete(notes)
        .where(and(eq(notes.userId, user.id), inArray(notes.clientId, clientIds)));
    } else if (tableType === 'tasks') {
      await db
        .delete(tasks)
        .where(and(eq(tasks.userId, user.id), inArray(tasks.clientId, clientIds)));
    } else {
      await db
        .delete(alarms)
        .where(and(eq(alarms.userId, user.id), inArray(alarms.clientId, clientIds)));
    }
    return { deleted: clientIds.length };
  } catch (error) {
    console.error('Database delete failed:', error);
    throw new Error('Failed to delete requested records. Please try again later.', {
      cause: error,
    });
  }
}
