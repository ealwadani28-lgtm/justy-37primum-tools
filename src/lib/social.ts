import { SITE } from "@/data/tools";

type SocialAsset = { url: string };
type SocialMetaTag =
  | { property: string; content: string }
  | { name: string; content: string };

const assetModules = import.meta.glob("../assets/social/**/*.asset.json", {
  eager: true,
  import: "default",
}) as Record<string, SocialAsset>;

export function getSocialImageUrl(key: string) {
  const homeAsset = assetModules["../assets/social/home.jpg.asset.json"];
  if (!homeAsset) throw new Error("Home social image is missing");
  const asset = assetModules[`../assets/social/${key}.jpg.asset.json`] ?? homeAsset;
  return new URL(asset.url, `${SITE.url}/`).toString();
}

export function socialImageMeta(key: string, alt: string): SocialMetaTag[] {
  const image = getSocialImageUrl(key);
  return [
    { property: "og:image", content: image },
    { property: "og:image:secure_url", content: image },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: alt },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: alt },
  ];
}
