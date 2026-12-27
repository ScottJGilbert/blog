/** Content that is hard to fit on a phone: long words, wide tables, deep nesting, pictures of odd sizes in odd places. */
import {
  F, a, br, cell, checklist, code, collapsible, doc, equation, figma, h, image, layout, li, ol, p, quote, t, table, tok, tr, tweet, ul, youtube,
} from "../../../../packages/content/test/helpers/build";

const wide = (alt: string, caption?: string) => image("/demo/ridge-mist.webp", alt, { width: 1200, height: 800 }, caption);
const row = (header: boolean, ...values: string[]) => tr(...values.map((v) => cell([p(t(v))], { headerState: header ? 1 : 0 })));

export const stressTest = doc(
  h("h1", "A headline long enough to wrap over several lines on every phone, with one Donaudampfschifffahrtsgesellschaft in it"),
  p(t("A link that is its own address: "), a("https://example.com/a/very/long/path/that/never/ends", t("https://example.com/a/very/long/path/that/never/ends?with=a&query=string&and=more-of-it")), t(".")),
  p(t("Inline code that is long: "), t("pnpm --filter @blog/api exec vitest run test/admin/newsletters.test.ts", F.code), t(" in the middle of a sentence.")),
  h("h2", "Images"),
  p(wide("Mountain ridges, much wider than the email", "Wider than the email, with a caption that is itself long enough to need a second line on a phone.")),
  p(image("/demo/toy-bricks.webp", "A small picture of toy bricks", { width: 120, height: 80 })),
  p(t("A picture "), image("/demo/toy-bricks.webp", "toy bricks", { width: 48, height: 32 }), t(" in the middle of a line.")),
  p(image("/demo/morning-tea.webp", "A cup of tea, inserted without a size")),
  h("h2", "Columns"),
  layout("1fr 1fr", [p(wide("Ridges in the left column")), p(t("Two equal columns, a picture in each."))], [p(wide("Ridges in the right column")), p(t("The texts are not the same length, so the columns end at different heights."))]),
  layout("1fr 1fr 1fr", [h("h3", "One"), p(t("Three columns."))], [h("h3", "Two"), ul(li([t("with a list")]), li([t("of two items")]))], [h("h3", "Three"), p(t("and a "), a("https://example.com", t("link")), t("."))]),
  layout("1fr 3fr", [p(image("/demo/toy-bricks.webp", "Bricks", { width: 400, height: 267 }))], [p(t("A narrow picture beside a wide text, as in an author box or a product card."))]),
  h("h2", "Tables"),
  table([
    row(true, "Region", "January", "February", "March", "April", "May", "June"),
    row(false, "Northern Europe", "1,204,000", "1,310,500", "1,298,250", "1,402,100", "1,515,900", "1,622,300"),
    row(false, "Southern Europe", "904,000", "910,500", "998,250", "1,002,100", "1,115,900", "1,222,300"),
  ]),
  table([row(true, "Option", "What it means"), row(false, "Short", "A cell with a longer explanation, which has to wrap several times when the screen is narrow."), row(false, "Averylongidentifierwithoutspaces", "And one with a word that cannot wrap.")]),
  h("h2", "Lists"),
  ul(li([t("First level")]), li([ul(li([t("Second level")]), li([ul(li([t("Third level, with a sentence that is long enough to wrap onto another line")]))]))]), li([t("Back to the first")])),
  ol(li([t("One")]), li([t("Two, which is a longer item that wraps onto a second line on most phones")]), li([t("Three")])),
  checklist(li([t("A finished item")], { checked: true }), li([t("An open item with enough text to wrap onto a second line on a phone")], { checked: false })),
  h("h2", "Code"),
  code(
    "ts",
    tok("export", "keyword"), tok(" async function subscribe(email: string, options: SubscribeOptions = {}): Promise<Subscription> {"), br(),
    tok("  const response = await fetch(`${baseUrl}/api/me/subscription`, { method: \"PUT\", body: JSON.stringify({ email, ...options }) });"), br(),
    tok("}"),
  ),
  h("h2", "Boxes"),
  quote(t("A quotation that runs over a few lines, to see how much room its border and indent take away on a narrow screen.")),
  collapsible("A section that is folded up on the site", [p(t("In the email it is always open.")), code("sh", tok("pnpm install && pnpm build && pnpm test")), p(wide("Ridges in a box"))]),
  equation("\\sigma = \\sqrt{\\frac{1}{N} \\sum_{i=1}^{N} (x_i - \\mu)^2}", false),
  h("h2", "Embeds"),
  youtube("dQw4w9WgXcQ"),
  tweet("20"),
  tweet("1628832338187636740"),
  figma("nrPSsILSYjesyc5UHjYYa4"),
  layout("1fr 1fr", [youtube("dQw4w9WgXcQ")], [p(t("A video in a column."))]),
);
