import { cn } from './ui';

/** Client-side defence-in-depth sanitiser. Server already sanitises on write. */
export function sanitizeClient(html: string) {
  return String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|svg|math)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|form|svg|math)\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')?\s*javascript:[^"'\s>]*/gi, '$1="#"');
}

export default function RichText({ html, className }: { html?: string | null; className?: string }) {
  return <div className={cn('prose-school', className)} dangerouslySetInnerHTML={{ __html: sanitizeClient(html || '') }} />;
}
