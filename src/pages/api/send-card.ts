import type { APIRoute } from 'astro';
import * as items from '@wix/wix-data-items-sdk';
import { mergeUpdateCard } from '../../lib/cards';
import { getCurrentMember } from '../../lib/members';
import { isWixEmail, validateRecipientEmail } from '../../lib/validation';

const sendLog = new Map<string, number[]>();
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60 * 60 * 1000;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Wix K8s runtime injects env onto Astro locals (not process.env). */
function readEnv(locals: App.Locals | undefined, key: string): string | undefined {
  const bag = locals as Record<string, unknown> | undefined;
  const fromLocals = bag?.[key];
  if (typeof fromLocals === 'string' && fromLocals) return fromLocals;
  const nested = bag?.env as Record<string, unknown> | undefined;
  const fromNested = nested?.[key];
  if (typeof fromNested === 'string' && fromNested) return fromNested;
  const fromMeta = (import.meta.env as Record<string, string | undefined>)[key];
  if (fromMeta) return fromMeta;
  const fromProcess = process.env[key];
  if (fromProcess) return fromProcess;
  return undefined;
}

function checkRateLimit(memberId: string): boolean {
  const now = Date.now();
  const timestamps = (sendLog.get(memberId) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT) return false;
  timestamps.push(now);
  sendLog.set(memberId, timestamps);
  return true;
}

async function triggerSendAutomation(
  webhookUrl: string,
  payload: {
    email: string;
    cardUrl: string;
    firstName: string;
    personalMessage: string;
  },
): Promise<{ ok: boolean; activationId?: string; error?: string }> {
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    let parsed: { activationId?: string; message?: string } = {};
    try {
      parsed = JSON.parse(text) as { activationId?: string; message?: string };
    } catch {
      // non-JSON body
    }

    if (!res.ok) {
      return {
        ok: false,
        error: parsed.message || `Webhook HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }

    return { ok: true, activationId: parsed.activationId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Webhook request failed.',
    };
  }
}

/** Unauthenticated health check — confirms the route is reachable. */
export const GET: APIRoute = async ({ locals }) => {
  return json({
    ok: true,
    route: '/api/send-card',
    hasWebhookUrl: Boolean(readEnv(locals, 'AUTOMATION_WEBHOOK_URL')),
    hasPublicSiteUrl: Boolean(readEnv(locals, 'PUBLIC_SITE_URL')),
  });
};

export const POST: APIRoute = async ({ request, url, locals }) => {
  try {
    const member = await getCurrentMember();
    if (!member || !member.isWixEmployee) {
      return json({ error: 'Unauthorized — @wix.com login required.' }, 403);
    }

    if (!checkRateLimit(member.memberId)) {
      return json({ error: 'Rate limit exceeded. Max 10 sends per hour.' }, 429);
    }

    let body: {
      cardId?: string;
      recipientEmail?: string;
      recipientFirstName?: string;
      personalMessage?: string;
    };
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Invalid request body.' }, 400);
    }

    const { cardId, recipientEmail, recipientFirstName, personalMessage } = body;
    if (!cardId || !recipientEmail) {
      return json({ error: 'cardId and recipientEmail are required.' }, 400);
    }

    const firstName = (recipientFirstName || '').trim();
    if (!firstName) {
      return json({ error: 'recipientFirstName is required.' }, 400);
    }

    const emailError = validateRecipientEmail(recipientEmail);
    if (emailError) {
      return json({ error: emailError }, 400);
    }

    if (!isWixEmail(member.email)) {
      return json({ error: 'Only @wix.com members can send cards.' }, 403);
    }

    // Member identity comes from session cookies (client uses credentials: 'include').
    // GreetingCards allows SITE_MEMBER_AUTHOR read + SITE_MEMBER update. Avoid auth.elevate();
    // elevate is not supported for Headless and can surface as platform -3002.
    let card: Record<string, unknown>;
    try {
      card = (await items.get('GreetingCards', cardId)) as Record<string, unknown>;
    } catch (err) {
      console.error('[send-card] get failed:', err);
      return json(
        {
          error: 'Card not found.',
          detail: err instanceof Error ? err.message : String(err),
        },
        404,
      );
    }

    if (card.creatorMemberId !== member.memberId) {
      return json({ error: 'You can only send your own cards.' }, 403);
    }

    const viewSlug = (card.viewSlug as string) || crypto.randomUUID();
    const siteOrigin = (readEnv(locals, 'PUBLIC_SITE_URL') || url.origin).replace(/\/$/, '');
    const cardUrl = `${siteOrigin}/card/${viewSlug}`;
    const normalizedEmail = recipientEmail.trim().toLowerCase();

    // Persist slug before webhook. mergeUpdateCard avoids wiping design/title
    // (Wix Data update replaces the whole record).
    try {
      await mergeUpdateCard(cardId, {
        recipientEmail: normalizedEmail,
        personalMessage: personalMessage || '',
        status: 'sent',
        viewSlug,
        sentAt: new Date().toISOString(),
        previewUrl: cardUrl,
        sent: false,
      });
    } catch (err) {
      console.error('[send-card] update failed:', err);
      return json(
        {
          error: 'Failed to update card.',
          detail: err instanceof Error ? err.message : String(err),
        },
        500,
      );
    }

    const webhookUrl = readEnv(locals, 'AUTOMATION_WEBHOOK_URL');
    const automation = webhookUrl
      ? await triggerSendAutomation(webhookUrl, {
          email: normalizedEmail,
          cardUrl,
          firstName,
          personalMessage: personalMessage || '',
        })
      : { ok: false as const, error: 'AUTOMATION_WEBHOOK_URL is not configured.' };

    if (!automation.ok) {
      console.error('[send-card] automation webhook failed:', automation.error);
    } else {
      try {
        await mergeUpdateCard(cardId, {
          sent: true,
          previewUrl: cardUrl,
          viewSlug,
          status: 'sent',
        });
      } catch (err) {
        console.error('[send-card] sent-flag update failed:', err);
      }
    }

    return json({
      success: true,
      viewSlug,
      cardUrl,
      automationTriggered: automation.ok,
      activationId: automation.activationId,
      automationError: automation.error,
    });
  } catch (err) {
    console.error('[send-card] unhandled:', err);
    return json(
      {
        error: 'Send failed.',
        detail: err instanceof Error ? err.message : String(err),
      },
      500,
    );
  }
};
