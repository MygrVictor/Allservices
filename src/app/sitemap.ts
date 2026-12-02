import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const PAGES: {
  path: string;
  priority: number;
  changeFrequency: "weekly" | "monthly";
}[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/vacanciers", priority: 0.9, changeFrequency: "weekly" },
  { path: "/packs-ski", priority: 0.9, changeFrequency: "weekly" },
  { path: "/proprietaires", priority: 0.8, changeFrequency: "monthly" },
  { path: "/laverie-conciergerie", priority: 0.8, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.7, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.6, changeFrequency: "monthly" },
  { path: "/cgv", priority: 0.2, changeFrequency: "monthly" },
  { path: "/mentions-legales", priority: 0.2, changeFrequency: "monthly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PAGES.map((page) => ({
    url: `${SITE_URL}${page.path}`,
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
