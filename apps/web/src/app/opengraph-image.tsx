import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_DOMAIN } from "@/lib/site";

const TITLE = `Scott Gilbert's Blog`;

export const alt = TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ImageResponse can't read next/font's woff2 files, so the same families are kept as TTFs in assets/fonts.
const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

export default async function Image() {
  const [epilogue, manrope, manropeSemiBold, logo] = await Promise.all([
    font("Epilogue-ExtraBold.ttf"),
    font("Manrope-Regular.ttf"),
    font("Manrope-SemiBold.ttf"),
    // The same logo as at the top of emails.
    readFile(join(process.cwd(), "public/email/logo.png"), "base64"),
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
          padding: 90,
          backgroundColor: "#0c1f17",
          backgroundImage: "radial-gradient(500px 350px at 100% 0%, #1b6b4a, #0c1f17)",
          fontFamily: "Manrope",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 30, fontWeight: 600, color: "#a5dfbf" }}>
          {/* The file has a transparent edge: the margin lines the bulb up with the text below. */}
          <img src={`data:image/png;base64,${logo}`} alt="" width={48} height={48} style={{ marginLeft: -7 }} />
          {SITE_DOMAIN}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Epilogue", fontSize: 96, fontWeight: 800, letterSpacing: "-0.025em", color: "#e7eeea" }}>
            {TITLE}
          </div>
          <div style={{ marginTop: 32, fontSize: 36, color: "#a3b5ac" }}>Personal reflections, engineering and recipes</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Epilogue", data: epilogue, weight: 800 },
        { name: "Manrope", data: manrope, weight: 400 },
        { name: "Manrope", data: manropeSemiBold, weight: 600 },
      ],
    },
  );
}
