import { escapeHtml } from "@blog/content";
import type { Config } from "../config";

export type EmailBrand = Pick<Config, "siteUrl" | "siteDomain">;

/** Pictures used in emails: PNG files in `apps/web/public/email` (Outlook shows neither SVG nor WebP). */
export const emailIconBase = (brand: Pick<Config, "siteUrl">): string => `${brand.siteUrl.replace(/\/+$/, "")}/email`;

/** The band across the top of every email: the leaf and the address of the site. */
export function emailBanner(brand: EmailBrand): string {
  return (
    `<a href="${escapeHtml(brand.siteUrl)}" style="color:#ffffff;text-decoration:none;font-size:20px;line-height:28px;font-weight:700">` +
    `<img src="${escapeHtml(emailIconBase(brand))}/logo.png" alt="" width="24" height="24" style="border:0;vertical-align:middle;margin:0 10px 0 0">` +
    `<span style="vertical-align:middle">${escapeHtml(brand.siteDomain)}</span></a>`
  );
}
