import * as items from '@wix/wix-data-items-sdk';
import type { CardDesign, GreetingCard } from './types';

const COLLECTION = 'GreetingCards';

const SYSTEM_KEYS = new Set(['_id', '_owner', '_createdDate', '_updatedDate', '_createdDate$date', '_updatedDate$date']);

function parseCard(item: Record<string, unknown>): GreetingCard {
  return {
    _id: item._id as string,
    title: (item.title as string) || 'Untitled Card',
    designJson: (item.designJson as string) || '{}',
    background: item.background as string | undefined,
    thumbnail: item.thumbnail as string | undefined,
    creatorMemberId: item.creatorMemberId as string | undefined,
    creatorEmail: item.creatorEmail as string | undefined,
    recipientEmail: item.recipientEmail as string | undefined,
    personalMessage: item.personalMessage as string | undefined,
    status: (item.status as 'draft' | 'sent') || 'draft',
    viewSlug: (item.viewSlug as string) || '',
    sentAt: item.sentAt as string | undefined,
    sent: Boolean(item.sent),
    previewUrl: item.previewUrl as string | undefined,
  };
}

/** Wix Data `update` replaces the whole record — always merge with existing fields. */
export async function mergeUpdateCard(
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const existing = (await items.get(COLLECTION, id)) as Record<string, unknown>;
  const merged: Record<string, unknown> = { _id: id };
  for (const [key, value] of Object.entries(existing)) {
    if (SYSTEM_KEYS.has(key)) continue;
    merged[key] = value;
  }
  Object.assign(merged, patch);
  merged._id = id;
  await items.update(COLLECTION, merged);
}

export function parseDesign(json: string): CardDesign {
  try {
    const parsed = JSON.parse(json) as CardDesign;
    if (!parsed?.canvas || !Array.isArray(parsed.layers)) {
      return { version: 1, canvas: { width: 500, height: 700, background: '#FF69B4' }, layers: [] };
    }
    return parsed;
  } catch {
    return { version: 1, canvas: { width: 500, height: 700, background: '#FF69B4' }, layers: [] };
  }
}

export async function queryCardsByMember(memberId: string): Promise<GreetingCard[]> {
  // GreetingCards read is ANYONE; filter to this creator. No elevate (unsupported on Headless prod).
  const { items: results } = await items
    .query(COLLECTION)
    .eq('creatorMemberId', memberId)
    .descending('_createdDate')
    .limit(50)
    .find();
  return results.map((item) => parseCard(item as Record<string, unknown>));
}

export async function getCardBySlug(slug: string): Promise<GreetingCard | null> {
  const { items: results } = await items.query(COLLECTION).eq('viewSlug', slug).limit(1).find();
  if (!results.length) return null;
  return parseCard(results[0] as Record<string, unknown>);
}

export async function getCardById(id: string): Promise<GreetingCard | null> {
  try {
    const item = await items.get(COLLECTION, id);
    return parseCard(item as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function queryCardAssets() {
  // CardAssets read is ANYONE
  const { items: results } = await items.query('CardAssets').ascending('sortOrder').limit(100).find();
  return results;
}
