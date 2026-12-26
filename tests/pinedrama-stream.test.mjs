import assert from "node:assert/strict";
import { test } from "node:test";
import { findPineDramaStreamUrl } from "../src/lib/pinedrama-stream.ts";

const hd = "https://video.example/video/episode-1/?mime_type=video_mp4&token=a%2Bb";
const sd = "https://video.example/video/episode-1-sd/?mime_type=video_mp4";

test("accepts extensionless best_url and preserves signed query bytes", () => {
  assert.equal(findPineDramaStreamUrl({ best_url: hd, main: { indo_cdn_urls: [sd] } }), hd);
});

test("uses alternate HD when main HD is empty", () => {
  assert.equal(findPineDramaStreamUrl({
    main: { indo_hd_cdn_urls: [], indo_cdn_urls: [sd] },
    alt: { indo_hd_cdn_urls: [hd] },
  }), hd);
});

test("skips malformed entries and falls back to CDN list", () => {
  assert.equal(findPineDramaStreamUrl({
    best_url: "javascript:alert(1)",
    main: { indo_cdn_urls: [null, "invalid", "file:///video.mp4"], cdn_urls: [sd] },
  }), sd);
});

test("does not mistake metadata URLs for a stream", () => {
  for (const value of [null, [], {}, { cover: hd, url: hd }, { best_url: "https://user:pass@video.example/" }]) {
    assert.equal(findPineDramaStreamUrl(value), undefined);
  }
});
