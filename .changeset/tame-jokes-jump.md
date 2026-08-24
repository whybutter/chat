---
"@chat-adapter/telegram": minor
---

Honor `disabled` on button actions. Disabled buttons render with Telegram's `disabled: {}` marker instead of `callback_data`, so they're shown inactive and don't trigger a callback query.
