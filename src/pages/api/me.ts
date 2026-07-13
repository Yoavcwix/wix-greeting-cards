import type { APIRoute } from 'astro';
import { getCurrentMember } from '../../lib/members';

export const GET: APIRoute = async () => {
  const member = await getCurrentMember();
  if (!member) {
    return new Response(JSON.stringify({ authenticated: false }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(
    JSON.stringify({
      authenticated: true,
      member: {
        memberId: member.memberId,
        email: member.email,
        displayName: member.displayName,
        isWixEmployee: member.isWixEmployee,
      },
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
};
