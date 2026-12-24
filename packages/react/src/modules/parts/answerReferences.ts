// Read references after Markdown has found its marks, so &#42; shows an asterisk without opening italics.

import { decodeHTMLStrict } from 'entities/decode';

// CommonMark §2.5 requires the semicolon and limits the digits even when they are leading zeros.
const REFERENCE = /&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][a-z\d]{1,30});/gi;

export function decodeReferences(text: string): string {
  return text.includes('&') ? text.replace(REFERENCE, decodeHTMLStrict) : text;
}

// Link destinations and image descriptions skip the inline escape reader. Each pair of backslashes
// leaves one, and an odd one escapes the ampersand. Match only from the start of a run of backslashes.
const WITH_ESCAPES = new RegExp(String.raw`(?<!\\)(\\*)(${REFERENCE.source})`, 'gi');

export function decodeMarkdownReferences(text: string): string {
  if (!text.includes('\\')) {
    return decodeReferences(text);
  }
  return text.replace(WITH_ESCAPES, (_, slashes: string, reference: string) => {
    const prefix = slashes.slice(0, Math.floor(slashes.length / 2));
    return prefix + (slashes.length % 2 === 1 ? reference : decodeHTMLStrict(reference));
  });
}
