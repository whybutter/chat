import type { IncomingMessage } from "node:http";
import { Readable } from "node:stream";
import { NetworkError } from "@chat-adapter/shared";
import { describe, expect, it, vi } from "vitest";
import { download, validate } from "./fetch";

function response(
  body: string,
  status = 200,
  headers: IncomingMessage["headers"] = {}
): IncomingMessage {
  return Object.assign(Readable.from([Buffer.from(body)]), {
    headers,
    statusCode: status,
    statusMessage: "OK",
  }) as IncomingMessage;
}

describe("Messenger attachment fetch", () => {
  it.each([
    "https://cdn.fbsbx.com/file",
    "https://lookaside.fbsbx.com/file",
    "https://scontent.xx.fbcdn.net/file",
    "https://SContent.XX.FBCDN.NET/file",
  ])("accepts Meta CDN URL %s", (url) => {
    expect(validate(url)).toBeInstanceOf(URL);
  });

  it.each([
    "https://example.com/file",
    "https://fbcdn.net.attacker.example/file",
    "https://cdn.fbsbx.com./file",
    "http://cdn.fbsbx.com/file",
    "https://cdn.fbsbx.com:8443/file",
    "https://127.0.0.1/file",
    "https://2130706433/file",
  ])("rejects untrusted attachment URL %s", (url) => {
    expect(() => validate(url)).toThrow(NetworkError);
  });

  it("downloads from a Meta CDN host", async () => {
    const transport = vi.fn(async () => response("media"));

    await expect(
      download("https://cdn.fbsbx.com/file", transport)
    ).resolves.toEqual(Buffer.from("media"));
  });

  it("rejects redirects away from Meta CDN hosts", async () => {
    const transport = vi.fn(async () =>
      response("", 302, { location: "https://example.com/file" })
    );

    await expect(
      download("https://cdn.fbsbx.com/file", transport)
    ).rejects.toThrow("Refusing to fetch an untrusted attachment URL");
    expect(transport).toHaveBeenCalledOnce();
  });

  it("normalizes transport failures", async () => {
    const transport = vi.fn(async () => {
      throw new Error("offline");
    });

    await expect(
      download("https://cdn.fbsbx.com/file", transport)
    ).rejects.toMatchObject({
      adapter: "messenger",
      message: "Failed to download Messenger attachment",
    });
  });

  it("rejects unsuccessful responses", async () => {
    const transport = vi.fn(async () => response("missing", 404));

    await expect(
      download("https://cdn.fbsbx.com/file", transport)
    ).rejects.toMatchObject({
      adapter: "messenger",
      message: "Failed to fetch file: 404 OK",
    });
  });

  it("uses Messenger network errors", () => {
    expect.assertions(2);
    try {
      validate("https://example.com/file");
    } catch (error) {
      expect(error).toBeInstanceOf(NetworkError);
      expect((error as NetworkError).adapter).toBe("messenger");
    }
  });
});
