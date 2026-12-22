/** Transactional email builders: plain functions returning `{ subject, html, text }` (no template engine). */
import { escapeHtml, wrapEmailHtml } from "@blog/content";
import { emailBanner, type EmailBrand } from "../../lib/email-brand";

export { escapeHtml };

export interface Rendered {
  subject: string;
  html: string;
  text: string;
}

interface LayoutInput {
  heading: string;
  paragraphs: string[];
  button?: { label: string; url: string };
  footer?: string;
}

function layout(brand: EmailBrand, i: LayoutInput): string {
  const paras = i.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#1f2937">${escapeHtml(p)}</p>`).join("");
  const button = i.button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(i.button.url)}" style="display:inline-block;background:#0f4a33;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:6px">${escapeHtml(i.button.label)}</a></p>` +
      `<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#6b7280">If the button does not work, copy and paste this link into your browser:<br><a href="${escapeHtml(i.button.url)}" style="color:#0f4a33;word-break:break-all">${escapeHtml(i.button.url)}</a></p>`
    : "";
  return wrapEmailHtml(`<h1 style="margin:8px 0 16px;font-size:22px;line-height:1.3;color:#111827">${escapeHtml(i.heading)}</h1>${paras}${button}`, {
    title: i.heading,
    bannerHtml: emailBanner(brand),
    footerHtml: i.footer && escapeHtml(i.footer),
  });
}

function text(i: LayoutInput): string {
  return [i.heading, "", ...i.paragraphs.flatMap((p) => [p, ""]), ...(i.button ? [`${i.button.label}: ${i.button.url}`, ""] : []), ...(i.footer ? [i.footer] : [])]
    .join("\n")
    .trim();
}

export function verifyEmail(i: EmailBrand & { name: string; url: string }): Rendered {
  const l: LayoutInput = {
    heading: "Confirm your email address",
    paragraphs: [`Hi ${i.name || "there"}, thanks for signing up. Please confirm your email address to finish setting up your account.`, "This link expires in 1 hour."],
    button: { label: "Confirm email", url: i.url },
    footer: "If you did not create an account you can ignore this email.",
  };
  return { subject: `Confirm your email for ${i.siteDomain}`, html: layout(i, l), text: text(l) };
}

export function resetPasswordEmail(i: EmailBrand & { name: string; url: string }): Rendered {
  const l: LayoutInput = {
    heading: "Reset your password",
    paragraphs: [`Hi ${i.name || "there"}, we received a request to reset your password.`, "This link expires in 1 hour. If you did not ask for this, you can safely ignore this email — your password will not change."],
    button: { label: "Choose a new password", url: i.url },
  };
  return { subject: `Reset your ${i.siteDomain} password`, html: layout(i, l), text: text(l) };
}
