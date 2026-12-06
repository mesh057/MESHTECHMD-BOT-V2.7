# MESHTECH V2.5 vs V2.7 command analysis

## Findings

V2.5 is not just a previous minor version: it contains a much larger legacy command tree (games, cPanel, sports, logos, notes, temporary mail, converters, search tools, subscriptions, and many settings). V2.7 has a smaller, reorganized plugin tree. Many V2.5 names are aliases for functionality that V2.7 already exposes under another name, so copying every name would create collisions and inconsistent handlers.

The most important true gap requested here was the V2.5 automatic chatbot. V2.5 had `setchatbot`/`chatbot`/`setai`, `setchatbotmode`/`chatbotmode`/`aimode`, and a background handler that answered ordinary non-command messages. V2.7 previously had only explicit AI commands and incorrectly reserved `chatbot` as an AI alias.

## Added to V2.7

- `setchatbot`, aliases `chatbot`, `setai`: `on`, `off`, or `audio`.
- `setchatbotmode`, aliases `chatbotmode`, `aimode`: `inbox`, `groups`, or `allchats`.
- Automatic text chatbot replies using the resilient V2.7 AI provider engine.
- Automatic voice-note replies for `CHATBOT=audio` using Google TTS.
- Duplicate/cooldown protection, per-chat short conversation history, command exclusion, and group/inbox scope filtering.
- `meshtechai` alias for the V2.5 explicit AI command.

## Complete import

The complete V2.5 `commands/` tree and its supporting `meshtech/` modules are now included under `legacy-v25/`. The compatibility plugin loads all 340 V2.5 registrations and adapts them to the V2.7 dispatcher. In the combined bot, V2.7 handlers win when names collide, while V2.5-only command patterns and aliases are registered. The adapter covers cPanel/panel administration, games, sports, logos, notes, subscription/payment commands, temporary mail, converters, search/tools, downloaders, and settings.

Two V2.5 body-listener registrations (`$` shell and `>` JavaScript owner tools) are also loaded as body events rather than ordinary command patterns.
