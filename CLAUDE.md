# LlamaChat Studio

Local chat app: Next.js (Pages Router), React 19, JavaScript, MongoDB through Mongoose, and a llama.cpp server. Read `README.md` for setup and the API, and `CONTRIBUTING.md` for code rules.

## Commands

- `npm run dev`: development server
- `npm run build`: the only automated check. There are no tests or lint rules.

Do not build in this folder while its dev server is running: both write to `.next`.

## Safety

- The default database, `chatAppDB`, can hold the user's real chats. Test with another `MONGODB_URI`.
- This repository is public. Never commit `.env`, private chats or licensed fonts.

## How it fits together

- `pages/index.js` connects the contexts, `hooks/useChat.js` and the components.
- `context/ChatContext.js`: chats, projects and saving. `AIContext.js`: the active model and generation settings. `UIContext.js`: layout, kept in localStorage.
- `hooks/useChat.js` runs one answer at a time. The answer can belong to a chat that is not on screen.
- `pages/api/generate-chat-completion.js` trims old messages with `lib/chat/buildMessages.js`, then streams JSON lines from `pages/api/OpenAIChatStream.js`. That file is a helper, not a route.
- `lib/chat/buildSystemPrompt.js` joins the prompts in this order: Act, Mode, project instructions, the chat's system prompt.
- `model/` holds the model list. `models/` holds the Mongoose schemas.

## Easy to get wrong

- Restart the dev server after a schema change, or Mongoose drops the new fields without an error.
- `key` in `model/model.js` must match the model's id in llama.cpp. `maxTokens` there is the context size, not the reply limit.
- `SettingsSidebar` stays mounted while closed. Unmounting it resets the generation settings.
- Tailwind runs without its global reset. shadcn parts need the `chat-ui dark` wrapper.
- User and model text needs `dir="auto"`.
- Lock files are ignored by git on purpose.

## Leftover code

Nothing uses these, so do not copy from them: `models/ChatMessage.js`, `model/Content.js`, `utils/`, `components/Atoms`, `Buttons`, `Inputs`, `Lists`, `Loadings` and `controls`, `lib/chat/chatTitle.js`, `lib/chat/sanitizeMessage.js`, and the API routes `clear` and `test` under `/api/chats/:chatId`.
