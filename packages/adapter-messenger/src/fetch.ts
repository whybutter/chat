import { fetcher, NetworkError } from "@chat-adapter/shared";

const media = fetcher({
  adapter: "messenger",
  hosts: ["fbsbx.com", "fbcdn.net"],
});

export const { validate } = media;

export async function download(
  url: string,
  transport?: Parameters<typeof media.download>[1]
): Promise<Buffer> {
  try {
    return await media.download(url, transport);
  } catch (error) {
    if (error instanceof NetworkError) {
      throw error;
    }
    throw new NetworkError(
      "messenger",
      "Failed to download Messenger attachment",
      error instanceof Error ? error : undefined
    );
  }
}
