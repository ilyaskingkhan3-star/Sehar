import { getAccessToken } from './googleDriveService';

export interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
  historyId: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  snippet: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  timestamp: number;
  labelIds: string[];
  isUnread: boolean;
  isStarred: boolean;
  hasAttachment?: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
  bodyHtml?: string;
  cc?: string;
  bcc?: string;
}

export interface GmailSendParams {
  to: string;
  subject: string;
  body: string;
  cc?: string;
  bcc?: string;
}

export interface GmailLabel {
  id: string;
  name: string;
  type: string;
  messagesTotal?: number;
  messagesUnread?: number;
}

/**
 * Base64 URL safe encoder according to RFC 4648
 */
function utf8ToBase64Url(str: string): string {
  try {
    return btoa(unescape(encodeURIComponent(str)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  } catch (e) {
    return btoa(str)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
}

/**
 * Base64 URL safe decoder
 */
function base64UrlToUtf8(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  try {
    return decodeURIComponent(escape(atob(base64)));
  } catch (e) {
    try {
      return atob(base64);
    } catch (_) {
      return str;
    }
  }
}

/**
 * Extract email header by name
 */
function getHeader(headers: Array<{ name: string; value: string }> | undefined, name: string): string {
  if (!headers || !Array.isArray(headers)) return '';
  const h = headers.find(item => item.name.toLowerCase() === name.toLowerCase());
  return h ? h.value : '';
}

/**
 * Extract plain text / HTML body from message parts payload recursively
 */
function extractBody(payload: any): { text: string; html?: string } {
  let text = '';
  let html = '';

  if (!payload) return { text, html };

  if (payload.body && payload.body.data) {
    const decoded = base64UrlToUtf8(payload.body.data);
    if (payload.mimeType === 'text/html') {
      html = decoded;
    } else {
      text = decoded;
    }
  }

  if (payload.parts && Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body && part.body.data) {
        text = text || base64UrlToUtf8(part.body.data);
      } else if (part.mimeType === 'text/html' && part.body && part.body.data) {
        html = html || base64UrlToUtf8(part.body.data);
      } else if (part.parts) {
        const sub = extractBody(part);
        text = text || sub.text;
        html = html || (sub.html || '');
      }
    }
  }

  return { text, html };
}

/**
 * Get current user's Gmail profile (email, message total)
 */
export async function getGmailProfile(): Promise<GmailProfile> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Gmail authorization required. Please sign in with Google.');
  }

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Gmail profile error (${res.status}): ${errorBody}`);
  }

  return res.json();
}

/**
 * List Gmail messages with metadata (Sender, Subject, Date, Snippet, Labels)
 */
export async function listGmailMessages(params?: {
  q?: string;
  maxResults?: number;
  pageToken?: string;
  labelIds?: string[];
}): Promise<{ messages: GmailMessageSummary[]; nextPageToken?: string }> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Gmail authorization required. Please sign in with Google.');
  }

  const url = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  url.searchParams.set('maxResults', String(params?.maxResults || 20));

  if (params?.q) {
    url.searchParams.set('q', params.q);
  }
  if (params?.pageToken) {
    url.searchParams.set('pageToken', params.pageToken);
  }
  if (params?.labelIds && params.labelIds.length > 0) {
    params.labelIds.forEach(lbl => url.searchParams.append('labelIds', lbl));
  }

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Gmail list messages error (${res.status}): ${errorBody}`);
  }

  const data = await res.json();
  const rawList: Array<{ id: string; threadId: string }> = data.messages || [];

  if (rawList.length === 0) {
    return { messages: [], nextPageToken: data.nextPageToken };
  }

  // Fetch metadata for each message in parallel (batched max 20)
  const summaries = await Promise.all(
    rawList.map(async (item) => {
      try {
        const metaRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/json'
            }
          }
        );

        if (!metaRes.ok) return null;
        const msg = await metaRes.json();
        const headers = msg.payload?.headers || [];
        const labelIds = msg.labelIds || [];

        const dateStr = getHeader(headers, 'Date');
        const timestamp = parseInt(msg.internalDate, 10) || (dateStr ? new Date(dateStr).getTime() : Date.now());

        return {
          id: msg.id,
          threadId: msg.threadId,
          snippet: msg.snippet || '',
          from: getHeader(headers, 'From') || 'Unknown Sender',
          to: getHeader(headers, 'To'),
          subject: getHeader(headers, 'Subject') || '(No Subject)',
          date: dateStr,
          timestamp,
          labelIds,
          isUnread: labelIds.includes('UNREAD'),
          isStarred: labelIds.includes('STARRED'),
        } as GmailMessageSummary;
      } catch (_) {
        return null;
      }
    })
  );

  const cleanSummaries = summaries.filter((s): s is GmailMessageSummary => s !== null);

  return {
    messages: cleanSummaries,
    nextPageToken: data.nextPageToken
  };
}

/**
 * Fetch full message content including body text and HTML
 */
export async function getGmailMessage(id: string): Promise<GmailMessageDetail> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Gmail authorization required. Please sign in with Google.');
  }

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Gmail get message error (${res.status}): ${errorBody}`);
  }

  const msg = await res.json();
  const headers = msg.payload?.headers || [];
  const labelIds = msg.labelIds || [];
  const dateStr = getHeader(headers, 'Date');
  const timestamp = parseInt(msg.internalDate, 10) || (dateStr ? new Date(dateStr).getTime() : Date.now());

  const { text, html } = extractBody(msg.payload);

  return {
    id: msg.id,
    threadId: msg.threadId,
    snippet: msg.snippet || '',
    from: getHeader(headers, 'From') || 'Unknown Sender',
    to: getHeader(headers, 'To'),
    cc: getHeader(headers, 'Cc'),
    bcc: getHeader(headers, 'Bcc'),
    subject: getHeader(headers, 'Subject') || '(No Subject)',
    date: dateStr,
    timestamp,
    labelIds,
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
    bodyText: text || msg.snippet || '',
    bodyHtml: html
  };
}

/**
 * Send an email message via Gmail API
 */
export async function sendGmailMessage(params: GmailSendParams): Promise<{ id: string; threadId: string }> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Gmail authorization required. Please sign in with Google.');
  }

  // Construct standard RFC 2822 email format
  const headers = [
    `To: ${params.to}`,
    params.cc ? `Cc: ${params.cc}` : '',
    params.bcc ? `Bcc: ${params.bcc}` : '',
    `Subject: =?utf-8?B?${btoa(unescape(encodeURIComponent(params.subject)))}?=`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
    ''
  ].filter(line => line !== '').join('\r\n');

  const emailRaw = `${headers}\r\n\r\n${params.body}`;
  const base64UrlEncoded = utf8ToBase64Url(emailRaw);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      raw: base64UrlEncoded
    })
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Gmail send error (${res.status}): ${errorBody}`);
  }

  return res.json();
}

/**
 * Move message to Trash
 */
export async function trashGmailMessage(id: string): Promise<{ id: string }> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Gmail authorization required. Please sign in with Google.');
  }

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/trash`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Gmail trash error (${res.status}): ${errorBody}`);
  }

  return res.json();
}

/**
 * Permanently delete message from Gmail
 */
export async function deleteGmailMessage(id: string): Promise<void> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Gmail authorization required. Please sign in with Google.');
  }

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!res.ok && res.status !== 204) {
    const errorBody = await res.text();
    throw new Error(`Gmail delete error (${res.status}): ${errorBody}`);
  }
}

/**
 * Mark message as read
 */
export async function markGmailAsRead(id: string): Promise<void> {
  const token = await getAccessToken();
  if (!token) return;

  await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      removeLabelIds: ['UNREAD']
    })
  });
}

/**
 * Mark message as unread
 */
export async function markGmailAsUnread(id: string): Promise<void> {
  const token = await getAccessToken();
  if (!token) return;

  await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      addLabelIds: ['UNREAD']
    })
  });
}

/**
 * Toggle Star status
 */
export async function toggleStarGmailMessage(id: string, isStarred: boolean): Promise<void> {
  const token = await getAccessToken();
  if (!token) return;

  await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      addLabelIds: isStarred ? [] : ['STARRED'],
      removeLabelIds: isStarred ? ['STARRED'] : []
    })
  });
}

/**
 * List labels in Gmail
 */
export async function listGmailLabels(): Promise<GmailLabel[]> {
  const token = await getAccessToken();
  if (!token) return [];

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/labels', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });

  if (!res.ok) return [];
  const data = await res.json();
  return data.labels || [];
}
