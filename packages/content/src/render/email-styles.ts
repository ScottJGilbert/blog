/**
 * Inline styles for the `email` target. Mail clients may ignore (or strip) <style> blocks and classes, so every
 * element carries what it needs. Values are deliberately conservative (no flex/grid/calc/var, px units), and spacing is
 * kept small: nested blocks (a table in a column, code in a box) add up quickly on a 320px screen.
 */
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "Menlo,Consolas,Monaco,'Courier New',monospace";

/** Side padding of the content column, and the widest thing that fits in the default 600px document. */
export const EMAIL_GUTTER_PX = 16;
export const EMAIL_CONTENT_PX = 600 - 2 * EMAIL_GUTTER_PX;
/** Padding and borders, left and right, of a table cell and of a collapsible box. */
export const EMAIL_CELL_INSET_PX = 18;
export const EMAIL_COLLAPSIBLE_INSET_PX = 22;
/** The one class in email output: `wrapEmailHtml` stacks these cells on small screens; without it they stay side by side. */
export const EMAIL_COLUMN_CLASS = "email-col";

/** One indent step, and the deepest one: the web step (40px) would eat a phone-wide column. */
export const EMAIL_INDENT_PX = 16;
export const EMAIL_MAX_INDENT = 4;

export const EMAIL = {
  font: FONT,
  mono: MONO,
  p: "margin:0 0 16px 0;line-height:1.6",
  pCell: "margin:0 0 4px 0;line-height:1.5",
  heading: {
    h1: "margin:0 0 16px 0;font-size:28px;line-height:1.25;font-weight:700",
    h2: "margin:24px 0 12px 0;font-size:24px;line-height:1.3;font-weight:700",
    h3: "margin:20px 0 10px 0;font-size:20px;line-height:1.3;font-weight:700",
    h4: "margin:18px 0 8px 0;font-size:18px;line-height:1.35;font-weight:700",
    h5: "margin:16px 0 8px 0;font-size:16px;line-height:1.4;font-weight:700",
    h6: "margin:16px 0 8px 0;font-size:14px;line-height:1.4;font-weight:700;text-transform:uppercase",
  },
  quote: "margin:0 0 16px 0;padding:0 0 0 12px;border-left:3px solid #ced0d4;color:#65676b;line-height:1.6",
  link: "color:#216fdb;text-decoration:underline",
  hr: "border:none;border-top:1px solid #cccccc;margin:20px 0",
  list: "margin:0 0 16px 0;padding:0 0 0 22px;line-height:1.6",
  ulCheck: "margin:0 0 16px 0;padding:0 0 0 22px;line-height:1.6;list-style-type:none",
  li: "margin:0 0 4px 0",
  liCheck: "margin:0 0 4px -1.4em;list-style-type:none",
  liNested: "margin:0;list-style-type:none",
  pre: `margin:0 0 16px 0;padding:10px 12px;background-color:#f0f2f5;border-radius:6px;font-family:${MONO};font-size:13px;line-height:1.5;white-space:pre-wrap;word-break:break-word;overflow:auto`,
  code: `font-family:${MONO};font-size:94%;background-color:#f0f2f5;padding:1px 4px;border-radius:3px`,
  mark: "background-color:#fff3b0;color:inherit",
  // a table that is too wide even with its text wrapped scrolls on its own instead of widening the whole email
  tableScroll: "margin:0 0 16px 0;max-width:100%;overflow:auto",
  table: "border-collapse:collapse;width:100%",
  th: "border:1px solid #bbbbbb;padding:6px 8px;vertical-align:top;text-align:left;background-color:#f2f3f5;font-weight:700",
  td: "border:1px solid #bbbbbb;padding:6px 8px;vertical-align:top;text-align:left",
  img: "display:inline-block;max-width:100%;height:auto;border:0;outline:none;text-decoration:none",
  // block, so no gap opens below it; the black behind the thumbnail merges with the bars YouTube bakes into it
  embed: "width:100%;margin:0 0 16px 0;border:1px solid #d5d8dd;border-collapse:collapse",
  embedThumbCell: "padding:0;background-color:#000000;text-align:center",
  embedThumb: "display:block;width:100%;height:auto;border:0;outline:none;text-decoration:none;max-width:100%",
  embedCell: "padding:12px 14px;text-align:left;line-height:1.5",
  embedLabel: "font-size:13px;color:#65676b",
  embedLink: "color:#216fdb;text-decoration:underline;font-weight:700",
  // the X and Figma boxes copy the look of the real embeds: their colors, sizes and corners
  card: "width:100%;margin:0 0 16px 0;border:1px solid #cfd9de;border-radius:12px;border-collapse:separate",
  cardHead: "padding:14px 16px 0 16px;font-size:15px;line-height:1.35;color:#0f1419",
  cardMuted: "color:#536471",
  cardText: "padding:10px 16px 0 16px;font-size:19px;line-height:1.35;color:#0f1419;word-break:break-word",
  cardDate: "padding:10px 16px 0 16px;font-size:15px;line-height:1.35;color:#536471",
  cardLink: "color:#006fd6;text-decoration:none",
  cardAction: "padding:12px 16px 14px 16px",
  cardButton: "display:block;padding:7px 12px;border:1px solid #cfd9de;border-radius:18px;font-size:14px;line-height:1.4;font-weight:700;text-align:center;color:#006fd6;text-decoration:none",
  canvas: "padding:0;background-color:#f5f5f5;text-align:center",
  icon: "display:block;border:0;outline:none;text-decoration:none;max-width:100%",
  figure: "margin:0 0 16px 0;text-align:center",
  figcaption: "margin:6px 0 0 0;font-size:13px;line-height:1.4;color:#65676b",
  layoutTable: "width:100%;table-layout:fixed;margin:0 0 16px 0;border-collapse:collapse",
  layoutCell: "vertical-align:top",
  collapsible: "margin:0 0 16px 0;padding:8px 10px;border:1px solid #e5e7eb;border-radius:6px",
  collapsibleTitle: "margin:0 0 8px 0;font-weight:700;line-height:1.5",
} as const;
