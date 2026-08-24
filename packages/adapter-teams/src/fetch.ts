import { fetcher } from "@chat-adapter/shared";

const files = fetcher({
  adapter: "teams",
  hosts: [
    "sharepoint.com",
    "sharepoint.cn",
    "sharepoint.us",
    "sharepoint-mil.us",
    "dps.mil",
  ],
});

export const { download, lookup, read, resolver, validate } = files;
