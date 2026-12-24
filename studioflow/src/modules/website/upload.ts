import sharp from "sharp";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function uploadWebImage(bytes: Buffer) {
  let output: Buffer | undefined;
  try {
    const input = sharp(bytes, { limitInputPixels: 32_000_000, failOn: "warning" });
    const info = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(info.format) || (info.pages ?? 1) !== 1) return null;
    for (const [size, quality] of [[1920, 86], [1440, 79], [960, 74]]) {
      output = await input.clone().rotate().resize(size, size, { fit: "inside", withoutEnlargement: true })
        .webp({ quality }).toBuffer();
      if (output.length <= 1_400_000) break;
    }
  } catch { return null; }
  if (!output || output.length > 1_400_000) return null;
  const bucket = (await createSupabaseServerClient()).storage.from("web-assets");
  const name = crypto.randomUUID() + ".webp";
  const { error } = await bucket.upload(name, output, { contentType: "image/webp", upsert: false });
  if (error) throw error;
  return bucket.getPublicUrl(name).data.publicUrl;
}
