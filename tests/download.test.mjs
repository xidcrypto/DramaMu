import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublicAddress, validateDownloadUrl, downloadResponse, coverDownloadResponse } from "../src/lib/download-stream.ts";
import { downloadFilename } from "../src/lib/download-policy.ts";
import dns from "node:dns/promises";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";
import { PassThrough } from "node:stream";
import { EventEmitter } from "node:events";

test("download rejects internal, metadata and mapped addresses", () => {
  for (const address of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "172.16.0.1", "100.64.0.1", "::1", "::ffff:127.0.0.1", "fc00::1", "fe80::1", "2001:db8::1", "not-an-ip"]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
});

test("download requires HTTPS without credentials and preserves signed URLs", () => {
  for (const url of ["http://cdn.example/a.mp4", "file:///a", "https://user:pass@cdn.example/a", "https://cdn.example:8443/a", "https://cdn.example/a.m3u8"]) {
    assert.throws(() => validateDownloadUrl(url));
  }
  const signed = "https://cdn.example/video/1?token=a%2Bb&format=mp4";
  assert.equal(validateDownloadUrl(signed).href, signed);
});

test("download filename cannot inject headers or paths", () => {
  const filename = downloadFilename('../Drama\r\nX-Test: yes/"', 3);
  assert.match(filename, /Episode-03\.mp4$/);
  assert.doesNotMatch(filename, /[\r\n/"\\:]/);
  assert.equal(downloadFilename("你好", 1), "DramaMu-Episode-01.mp4");
});

test("invalid and multi-range downloads fail before contacting upstream", async () => {
  for (const range of ["invalid", "bytes=0-1,4-5", "bytes=-"]) {
    const response = await downloadResponse("https://unused.invalid/a.mp4", "episode.mp4", new AbortController().signal, range);
    assert.equal(response.status, 400);
  }
});

test("streams partial files with attachment headers and rechecks redirect destinations", async (t) => {
  const bytes = Buffer.from("synthetic-download-fixture");
  let redirect = false;
  let requests = 0;
  t.mock.method(dns, "lookup", async hostname => [{ address: hostname === "internal.example" ? "127.0.0.1" : "8.8.8.8", family: 4 }]);
  t.mock.method(https, "request", (_url, options, callback) => {
    requests++;
    assert.equal(options.headers.Range, "bytes=0-24");
    options.lookup("cdn.example", { all: true }, (error, addresses) => {
      assert.equal(error, null);
      assert.deepEqual(addresses, [{ address: "8.8.8.8", family: 4 }]);
    });
    const request = new EventEmitter();
    request.setTimeout = () => request;
    request.end = () => queueMicrotask(() => {
      const source = new PassThrough();
      source.statusCode = redirect ? 302 : 206;
      source.headers = redirect ? { location: "https://internal.example/a.mp4" } : {
        "content-type": "video/mp4", "content-length": String(bytes.length), "content-range": "bytes 0-24/100", "accept-ranges": "bytes",
      };
      callback(source);
      if (!redirect) source.end(bytes);
    });
    return request;
  });
  syncBuiltinESMExports();
  try {
    const response = await downloadResponse("https://cdn.example/a.mp4", "episode.mp4", new AbortController().signal, "bytes=0-24");
    assert.equal(response.status, 206);
    assert.equal(response.headers.get("content-disposition"), 'attachment; filename="episode.mp4"');
    assert.equal(response.headers.get("content-range"), "bytes 0-24/100");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
    redirect = true;
    await assert.rejects(() => downloadResponse("https://cdn.example/a.mp4", "episode.mp4", new AbortController().signal, "bytes=0-24"), /INVALID_DOWNLOAD_HOST/);
    assert.equal(requests, 2, "private redirect must not open another socket");
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});

test("cover downloads preserve image format and reject HTML responses", async (t) => {
  let contentType = "image/webp";
  const bytes = Buffer.from("synthetic-image-fixture");
  t.mock.method(dns, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
  t.mock.method(https, "request", (_url, options, callback) => {
    assert.match(options.headers.Accept, /image\/webp/);
    const request = new EventEmitter();
    request.setTimeout = () => request;
    request.end = () => queueMicrotask(() => {
      const source = new PassThrough();
      source.statusCode = 200;
      source.headers = { "content-type": contentType, "content-length": String(bytes.length) };
      callback(source);
      source.end(bytes);
    });
    return request;
  });
  syncBuiltinESMExports();
  try {
    const response = await coverDownloadResponse("https://cdn.example/cover", 'Drama\r\n"/Satu', new AbortController().signal);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/webp");
    assert.equal(response.headers.get("content-disposition"), 'attachment; filename="DramaSatu-Cover.webp"');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
    contentType = "text/html";
    const rejected = await coverDownloadResponse("https://cdn.example/cover", "Drama", new AbortController().signal);
    assert.equal(rejected.status, 502);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});
