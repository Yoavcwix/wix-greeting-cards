import { defineMiddleware } from 'astro:middleware';
import { getCurrentMember } from './lib/members';

const PROTECTED_PREFIXES = ['/create', '/my-cards'];

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!isProtected) {
    return next();
  }

  const member = await getCurrentMember();
  if (!member) {
    const returnUrl = encodeURIComponent(pathname);
    return context.redirect(`/api/auth/login?returnToUrl=${returnUrl}`);
  }

  if (!member.isWixEmployee) {
    return context.redirect('/unauthorized');
  }

  context.locals.member = member;
  return next();
});
