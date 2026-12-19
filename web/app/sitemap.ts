import type { MetadataRoute } from "next";

const SITE = "https://spotter-koica.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE}/` }, { url: `${SITE}/monitoring` }];
}
