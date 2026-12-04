import { readdir } from "node:fs/promises";
import { join } from "node:path";
import HomePage from "../features/home/HomePage";

async function loadPublicImages(folder: "hero" | "gallary") {
  try {
    const files = await readdir(join(process.cwd(), "public", folder), { withFileTypes: true });

    return files
      .filter((file) => file.isFile() && /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(file.name))
      .map((file) => file.name)
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
      .map((name) => `/${folder}/${encodeURIComponent(name)}`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export default async function LocalePage() {
  const [heroImages, galleryImages] = await Promise.all([
    loadPublicImages("hero"),
    loadPublicImages("gallary"),
  ]);

  return <HomePage heroImages={heroImages} galleryImages={galleryImages} />;
}
