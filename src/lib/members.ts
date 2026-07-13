import { members } from '@wix/members';
import { isWixEmail } from './validation';

export interface CurrentMemberInfo {
  memberId: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  isWixEmployee: boolean;
}

type EmailEntry = string | { email?: string | null } | null | undefined;

function normalizeEmailEntry(entry: EmailEntry): string {
  if (!entry) return '';
  if (typeof entry === 'string') return entry;
  return entry.email || '';
}

function pickEmail(member: {
  loginEmail?: string | null;
  loginEmailVerified?: boolean | null;
  contact?: {
    emails?: EmailEntry[] | { items?: EmailEntry[] };
  } | null;
}): string {
  if (member.loginEmail) return member.loginEmail;

  const emails = member.contact?.emails;
  if (Array.isArray(emails)) {
    return normalizeEmailEntry(emails[0]);
  }
  return normalizeEmailEntry(emails?.items?.[0]);
}

/**
 * Reads the currently authenticated site member from the request session.
 * Do NOT elevate — elevation runs as the app identity and has no "current member".
 * Use EXTENDED so loginEmail is included (PUBLIC omits it).
 */
export async function getCurrentMember(): Promise<CurrentMemberInfo | null> {
  try {
    const response = await members.getCurrentMember({
      fieldsets: [members.Set.EXTENDED],
    });
    const member = response.member;
    if (!member?._id) return null;

    const email = pickEmail(member);
    const firstName = member.contact?.firstName || member.profile?.nickname || 'Wixer';
    const lastName = member.contact?.lastName || '';

    return {
      memberId: member._id,
      email,
      firstName,
      lastName,
      displayName: `${firstName}${lastName ? ` ${lastName}` : ''}`.trim(),
      isWixEmployee: isWixEmail(email),
    };
  } catch (error) {
    console.error('[getCurrentMember] failed:', error);
    return null;
  }
}
