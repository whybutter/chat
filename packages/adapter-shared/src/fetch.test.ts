import type { IncomingMessage } from "node:http";
import { Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { NetworkError } from "./errors";
import { fetcher } from "./fetch";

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

describe("attachment fetch", () => {
  const files = fetcher({
    adapter: "test",
    hosts: ["files.example.com"],
    timeout: 20,
  });

  it.each([
    "https://files.example.com/file",
    "https://cdn.files.example.com/file",
    "https://FILES.EXAMPLE.COM/file",
  ])("accepts trusted URL %s", (url) => {
    expect(files.validate(url)).toBeInstanceOf(URL);
  });

  it.each([
    "invalid",
    "http://files.example.com/file",
    "https://files.example.com:8443/file",
    "https://files.example.com./file",
    "https://files.example.com.attacker.example/file",
    "https://attacker.example/file",
  ])("rejects untrusted URL %s", (url) => {
    expect(() => files.validate(url)).toThrow(NetworkError);
  });

  it.each([
    "https://127.0.0.1/file",
    "https://2130706433/file",
    "https://[::1]/file",
  ])("rejects internal URL %s", (url) => {
    expect(() => files.validate(url)).toThrow(
      "Refusing to fetch an internal attachment URL"
    );
  });

  it("returns validated DNS results to the socket", async () => {
    const addresses = [
      { address: "93.184.216.34", family: 4 as const },
      { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 as const },
    ];
    const query = vi.fn(async () => addresses);
    const lookup = files.resolver(query);

    const result = await new Promise<unknown>((fulfill, reject) => {
      lookup("files.example.com", { all: true }, (error, resolved) => {
        if (error) {
          reject(error);
          return;
        }
        fulfill(resolved);
      });
    });

    expect(query).toHaveBeenCalledWith("files.example.com", { all: true });
    expect(result).toEqual(addresses);
  });

  it("rejects any internal DNS result", async () => {
    const lookup = files.resolver(async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "10.0.0.1", family: 4 },
    ]);

    await expect(
      new Promise<void>((fulfill, reject) => {
        lookup("files.example.com", { all: true }, (error) => {
          if (error) {
            reject(error);
            return;
          }
          fulfill();
        });
      })
    ).rejects.toThrow("Refusing to fetch an internal attachment URL");
  });

  it("revalidates every redirect", async () => {
    const transport = vi
      .fn()
      .mockResolvedValueOnce(
        response("", 302, {
          location: "https://cdn.files.example.com/final",
        })
      )
      .mockResolvedValueOnce(response("file"));

    await expect(
      files.download("https://files.example.com/start", transport)
    ).resolves.toEqual(Buffer.from("file"));
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it("rejects redirects outside the allowlist", async () => {
    const transport = vi.fn(async () =>
      response("", 302, {
        location: "https://attacker.example/file",
      })
    );

    await expect(
      files.download("https://files.example.com/start", transport)
    ).rejects.toThrow("Refusing to fetch an untrusted attachment URL");
    expect(transport).toHaveBeenCalledOnce();
  });

  it("normalizes malformed redirect locations", async () => {
    const transport = vi.fn(async () =>
      response("", 302, { location: "http://[" })
    );

    await expect(
      files.download("https://files.example.com/start", transport)
    ).rejects.toMatchObject({
      adapter: "test",
      message: "Attachment redirect has an invalid location",
    });
  });

  it("rejects declared and streamed oversized responses", async () => {
    const declared = response("", 200, { "content-length": "6" });
    await expect(files.read(declared, 5)).rejects.toThrow(
      "Attachment exceeds the download limit"
    );

    const streamed = Object.assign(
      Readable.from([Buffer.from("abc"), Buffer.from("def")]),
      { headers: {} }
    ) as IncomingMessage;
    await expect(files.read(streamed, 5)).rejects.toThrow(
      "Attachment exceeds the download limit"
    );
  });

  it("times out stalled response bodies", async () => {
    const stalled = Object.assign(
      new Readable({
        read() {},
      }),
      { headers: {} }
    ) as IncomingMessage;

    await expect(files.read(stalled)).rejects.toThrow(
      "Attachment download timed out"
    );
  });
});
