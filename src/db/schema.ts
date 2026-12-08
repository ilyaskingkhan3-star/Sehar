import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notes = pgTable(
  'notes',
  {
    id: serial('id').primaryKey(),
    clientId: text('client_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    category: text('category').notNull().default('General'),
    pinned: boolean('pinned').notNull().default(false),
    createdAtMs: bigint('created_at_ms', { mode: 'number' }).notNull(),
    updatedAtMs: bigint('updated_at_ms', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('notes_user_client_idx').on(table.userId, table.clientId)]
);

export const tasks = pgTable(
  'tasks',
  {
    id: serial('id').primaryKey(),
    clientId: text('client_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    completed: boolean('completed').notNull().default(false),
    priority: text('priority').notNull().default('medium'),
    category: text('category').notNull().default('Personal'),
    dueDate: text('due_date'),
    createdAtMs: bigint('created_at_ms', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('tasks_user_client_idx').on(table.userId, table.clientId)]
);

export const alarms = pgTable(
  'alarms',
  {
    id: serial('id').primaryKey(),
    clientId: text('client_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    label: text('label').notNull(),
    time: text('time').notNull(),
    date: text('date').notNull(),
    triggerAt: bigint('trigger_at', { mode: 'number' }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
    triggered: boolean('triggered').notNull().default(false),
    createdAtMs: bigint('created_at_ms', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('alarms_user_client_idx').on(table.userId, table.clientId)]
);

export const messages = pgTable(
  'messages',
  {
    id: serial('id').primaryKey(),
    clientId: text('client_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    text: text('text').notNull(),
    timestampMs: bigint('timestamp_ms', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('messages_user_client_idx').on(table.userId, table.clientId)]
);

export const usersRelations = relations(users, ({ many }) => ({
  notes: many(notes),
  tasks: many(tasks),
  alarms: many(alarms),
  messages: many(messages),
}));

export const notesRelations = relations(notes, ({ one }) => ({
  author: one(users, {
    fields: [notes.userId],
    references: [users.id],
  }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  author: one(users, {
    fields: [tasks.userId],
    references: [users.id],
  }),
}));

export const alarmsRelations = relations(alarms, ({ one }) => ({
  author: one(users, {
    fields: [alarms.userId],
    references: [users.id],
  }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  author: one(users, {
    fields: [messages.userId],
    references: [users.id],
  }),
}));
