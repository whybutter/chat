---
"@chat-adapter/telegram": minor
"chat": minor
---

Support Telegram Bot API 10.3's Stop button for streamed drafts.

`StreamOptions` gains `canStop` and `keepOnStop`, which the Telegram adapter's native draft streaming (`nativeStreaming: true`, DM only) maps to the Bot API's `can_stop`/`keep_on_stop` parameters on `sendMessageDraft`/`sendRichMessageDraft`. When `canStop` is set, Telegram shows the user a native Stop button on the streamed draft.

On the inbound side, a new `onGenerationStopped` config hook on `TelegramAdapterConfig` fires when Telegram delivers a `stopped_message_generation` update (i.e. the user pressed Stop). This is a first-cut, Telegram-only notification hook — it isn't wired into a core `ChatInstance` primitive (unlike `processAction`/`processReaction`) and doesn't yet abort an in-flight `stream()` call. See the PR description for the open design question on whether/how to generalize this.
