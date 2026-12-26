export type Provider =
  | "pinedrama" | "dramabox" | "reelshort" | "shortmax" | "goodshort"
  | "netshort" | "melolo" | "mydrama" | "flickreels" | "freereels"
  | "anime" | "komik";

export interface MediaItem {
  id: string;              // ID asli dari provider (string)
  provider: Provider;
  category: "drama" | "anime" | "komik";
  slug: string;            // `${provider}-${slugify(title)}-${encodeURIComponent(id)}`
  title: string;
  cover: string;
  description: string;
  tags: string[];
  episodeCount?: number;
  year?: string;
  score?: number;
  extra?: Record<string, unknown>; // mis. vid, chapterUrl, key
}

export interface Episode {
  number: number;
  title: string;
  id?: string;             // chapterId / vid / chapterUrlId
  locked?: boolean;
}

export interface DramaDetail extends MediaItem {
  episodes: Episode[];
  streamRequiresKey: boolean;
}

export interface StreamInfo {
  url: string;             // MP4 langsung atau .m3u8
  type: "mp4" | "hls";
  headers?: Record<string, string>;
  decryptFrom?: string;    // URL terenkripsi → panggil /dramabox/decrypt-url-video dulu
}
