import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_DOMAIN } from "@/lib/site";

const TITLE = "Scott Gilbert’s Blog";

export const alt = TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// next/og reads no WOFF2 and no CSS variables, so the fonts and colours of the site are repeated here.
const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

/** The picture shown when a link to the site is shared. Drawn once, at build time. */
export default async function OpenGraphImage() {
  const [epilogue800, manrope500, manrope600] = await Promise.all([
    font("epilogue-latin-800-normal.woff"),
    font("manrope-latin-500-normal.woff"),
    font("manrope-latin-600-normal.woff"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "90px",
          backgroundColor: "#0b1f17",
          backgroundImage: "radial-gradient(500px 350px at 100% 0%, #1b6b4a, #0b1f17)",
          fontFamily: "Manrope",
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 600, color: "#a5d9bd" }}>{SITE_DOMAIN}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Epilogue", fontSize: 96, fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.1, color: "#e6ece8" }}>
            {TITLE}
          </div>
          <div style={{ marginTop: 28, fontSize: 36, fontWeight: 500, color: "#a8b8ae" }}>Personal reflections, engineering and recipes</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Epilogue", data: epilogue800, weight: 800, style: "normal" },
        { name: "Manrope", data: manrope500, weight: 500, style: "normal" },
        { name: "Manrope", data: manrope600, weight: 600, style: "normal" },
      ],
    },
  );
}
