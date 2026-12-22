/** Pictures of embeds, 16:9 like the embeds themselves, as PNG or JPEG bytes every mail client can show. */
export interface Still {
  bytes: Buffer;
  width: number;
  height: number;
}

const WIDTH = 1136; // twice the content column, for sharp screens
const HEIGHT = 639;

// native module: loaded when first needed, and a failure to load only costs the picture
const sharp = async () => (await import("sharp")).default;

const PLAY = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="156" height="110" viewBox="0 0 68 48"><path fill="#f00" d="M66.520 7.740c-.780-2.930-2.490-5.410-5.420-6.190C55.790.130 34 0 34 0S12.210.130 6.900 1.550C3.970 2.330 2.270 4.810 1.480 7.740.060 13.050 0 24 0 24s.060 10.950 1.480 16.260c.780 2.930 2.490 5.410 5.420 6.190C12.210 47.870 34 48 34 48s21.790-.130 27.100-1.550c2.930-.780 4.640-3.260 5.420-6.190C67.940 34.950 68 24 68 24s-.060-10.950-1.480-16.260z"/><path fill="#fff" d="M45 24 27 14v20z"/></svg>`,
);

/** YouTube's still with the play button; `cover` also cuts off the black bars of the 4:3 one. */
export async function videoStill(picture: Buffer): Promise<Still> {
  const bytes = await (await sharp())(picture).resize(WIDTH, HEIGHT, { fit: "cover" }).composite([{ input: PLAY }]).jpeg({ quality: 82 }).toBuffer();
  return { bytes, width: WIDTH, height: HEIGHT };
}

/** A Figma file's picture in the middle of Figma's grey canvas. */
export async function framed(picture: Buffer): Promise<Still> {
  const background = "#f5f5f5";
  const margin = 28;
  const bytes = await (await sharp())(picture)
    .resize(WIDTH - 2 * margin, HEIGHT - 2 * margin, { fit: "contain", background })
    .extend({ top: margin, bottom: margin, left: margin, right: margin, background })
    .flatten({ background })
    .png()
    .toBuffer();
  return { bytes, width: WIDTH, height: HEIGHT };
}
