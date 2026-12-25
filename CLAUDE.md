# LlamaChat Studio

Local chat app: Next.js (Pages Router), React 19, JavaScript, MongoDB through Mongoose, and a llama.cpp server. Read `README.md` for setup and the API, and `CONTRIBUTING.md` for code rules.

## Commands

- `npm run dev`: development server
- `npm test`: tests for `lib/`, with the test runner of Node.js. They need no database or model.
- `npm run build`: production build. There are no lint rules.

GitHub runs both for pull requests, see `.github/workflows/check.yml`.

Do not build in this folder while its dev server is running: both write to `.next`.

## Safety

- The default database, `chatAppDB`, can hold the user's real chats. Test with another `MONGODB_URI`.
- This repository is public. Never commit `.env`, private chats, backups or licensed fonts.

## How it fits together

- `pages/index.js` connects the contexts, `hooks/useChat.js` and the components.
- `context/ChatContext.js`: chats, projects, saving, and which chats are open in the two panes, `a` and `b`. `UIContext.js`: layout, kept in localStorage.
- `hooks/usePane.js` holds one pane's model, generation settings and system prompt. `components/ChatPanes.js` lays the panes out.
- `lib/llama/answers.js` runs one answer per chat on the server and saves it, also when the page is closed. The running ones are in memory. `hooks/useChat.js` shows them, and picks them up again after a reload. Answers are kept by chat id, and can belong to a chat that is not on screen.
- `pages/api/generate-chat-completion.js` trims old messages with `lib/chat/buildMessages.js`, then asks the model with `lib/llama/streamAnswer.js`. When the server's context is smaller than the app was told, `lib/llama/streamFitted.js` trims again to the size in its error. An answer that ends without a finish reason or `[DONE]` is a failure, and `cutOff` of a message says why it is not complete.
- `lib/chat/generationSettings.js` has the numbers of the sliders. They are saved with the chat, and another model starts from its own defaults.
- `lib/chat/buildSystemPrompt.js` joins the prompts in this order: Act, Mode, project instructions, the chat's system prompt.
- `lib/files/`: images are shrunk in the browser, and `/api/files` reads the text of PDFs and text files. Both are saved in `files` of a message, see `fileRules.js`. `buildMessages.js` adds them to the prompt and cuts long ones. `pdfLines.js` puts Persian and Arabic lines in reading order.
- `lib/llama/vision.js` asks llama.cpp which models can see images.
- `lib/db/sendError.js` answers failed chat and project requests, with a code when MongoDB cannot be reached. `components/ConnectionProblem.js` shows that.
- `lib/projects/deleteProject.js` deletes a project with its chats, and `projectDeletion.js` checks what the person confirmed, in the browser and on the server.
- `lib/backup/` makes and restores backups. It copies documents as they are, so new schema fields need no change there.
- `lib/claude/` imports a claude.ai export. The browser reads the ZIP and converts the chats, and `importChats.js` saves them on the server. `source` on a chat or project prevents duplicates. The export format is not documented by Anthropic.
- `lib/chat/searchPattern.js` makes the pattern for searching titles in the browser and messages in MongoDB. It treats Persian and Arabic letters alike.
- `model/` holds the built-in model list. Models added in the app are in MongoDB (`models/LlamaModel.js`), and `engines` of `ChatContext` has both. A model can have its own server, and the settings can replace `LLAMA_CPP_URL`, see `lib/llama/serverOfModel.js`.
- `models/` holds the Mongoose schemas.

## Easy to get wrong

- Restart the dev server after a schema change, or Mongoose drops the new fields without an error.
- `key` in `model/model.js` must match the model's id in llama.cpp. `maxTokens` there is the context size, not the reply limit.
- `SettingsSidebar` stays mounted while closed. Unmounting it resets the generation settings.
- Tailwind runs without its global reset. shadcn parts need the `chat-ui dark` wrapper.
- `next dev` covers the page for every `console.error`. Use `logError` for errors that the person is told about.
- User and model text needs `dir="auto"`.
- `styles/fonts.css` lists the fonts in `public/fonts`. IRANSans, for Persian and Arabic, is ignored by git because it may not be free to share. The app must look right without it, with Vazirmatn.
- Files in `lib/` that tests import need the `.js` ending in their own imports. Next.js works without it, Node.js does not.
- Lock files are ignored by git on purpose, so GitHub installs with `npm install`, not `npm ci`.
