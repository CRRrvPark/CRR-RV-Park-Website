/** Guest hrefs should be extensionless. Keep Netlify's form stub. */
export function stripInternalHtmlHref(href: string): string {
  if (!href) return href;
  if (href.includes('__forms.html')) return href;
  return href.replace(/\.html(?=[#?]|$)/g, '');
}
