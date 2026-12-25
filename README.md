# LlamaChat Studio

A self-hosted chat app for local language models. It runs on **Next.js** and **React**, stores chats in **MongoDB**, and gets its answers from a **llama.cpp** server.

> **Status:** in active development. It has no user accounts and is meant for use on your own computer. See [Security](#security).

## Features

**Chat**

- Answers stream in as the model writes them. You can stop one, regenerate the last one, or edit a message and send it again. Resending replaces everything after that message.
- Send images, PDFs and text files with a message: choose them, paste them, or drop them on the chat. See [Files](#files).
- Markdown with tables, highlighted code and copy buttons, or plain text.
- The model's reasoning, when it sends any, can be shown or hidden.
- Persian and other right-to-left text is detected per message.
- In long chats, the oldest messages are left out of the request so that it fits the model's context. They stay saved.

**Two chats side by side**

- Open a second chat next to the first, from the chat's header or from the sidebar. Each side has its own message box, model and settings.
- Drag the divider to resize them. In a narrow window, tabs switch between the two.
- Both can be asked at once. If your llama.cpp server handles one request at a time, the second answer waits for the first.

**Organizing**

- Projects group chats and have an icon, a color and shared instructions. In the sidebar each project opens to show its chats, above the chats without a project.
- Pin, rename, archive, delete, or move a chat to a project.
- Chats are grouped by date. `Ctrl+K` (`Cmd+K` on a Mac) searches their titles and every message, and opens a chat at the message it found.
- Import your chats from Claude. See [Import from Claude](#import-from-claude).
- Back up all chats and projects as one file, and restore them from it. See [Backup and restore](#backup-and-restore).

**Settings**

- A model, a system prompt, Mode and Act presets, and generation settings for each chat.
- Both sidebars can be resized or hidden. The left one can also shrink to a slim strip of icons.

## Quick start

You need:

- [Node.js](https://nodejs.org/) 22.12 or later
- [MongoDB](https://www.mongodb.com/docs/manual/installation/), running locally or reachable by URL
- [llama.cpp](https://github.com/ggml-org/llama.cpp) and at least one GGUF model

### 1. Install

```bash
git clone https://github.com/niiima/llama-chat-studio.git
cd llama-chat-studio
npm install
```

pnpm works too.

### 2. Configure

Copy `.env.example` to `.env` and change the values if yours differ.

| Variable | Required | Meaning |
| --- | --- | --- |
| `LLAMA_CPP_URL` | Yes | Address of the default llama.cpp server, without `/v1` |
| `MONGODB_URI` | No | Defaults to `mongodb://127.0.0.1:27017/chatAppDB` |
| `ALLOWED_HOSTS` | No | Other names to open the app under, see [Security](#security) |

### 3. Start llama.cpp

For example, to serve every model in a folder:

```bash
llama serve --models-dir "/path/to/models" --jinja --host 127.0.0.1 --port 8080 -c 8192 --reasoning-format deepseek
```

Add the GPU and cache options that suit your hardware. `--reasoning-format deepseek` lets the app separate reasoning from the answer.

### 4. Add your model

In the app, press the **Settings** button at the bottom of the sidebar's icons, or choose **Model settings…** in the model menu of the message box. There you can set your default server, if it is not the one in `.env`. To add a model, enter the address or port of its server, or leave it empty for the default one, press **Find models** and add yours. For a server that does not list its models, add one by hand with its id. These models are saved in the database.

You can also list a model in [`model/model.js`](model/model.js), which lets you set all its defaults:

```js
{
  id: 6,                  // unique
  name: "My model",       // shown in the menu
  key: "my-model-Q4_K_M", // the model's id in llama.cpp
  maxTokens: 8192,        // context size, no larger than the server's -c
  max_response_tokens: 2048,
  temperature: 0.7,
  top_p: 0.95,
  top_k: 40,
}
```

`http://127.0.0.1:8080/v1/models` lists the ids that your server knows.

### 5. Run

```bash
npm run dev
```

Open <http://localhost:3000>, press **New chat**, and choose your model in the message box.

For a production build, run `npm run build` and then `npm start`.

## How it works

```text
Browser ── Next.js API routes ──┬── MongoDB    chats, messages, projects
                                └── llama.cpp  /v1/chat/completions
```

| Path | Contents |
| --- | --- |
| `pages/index.js` | The only page. Connects the state to the components |
| `pages/api/` | API routes |
| `components/chat/`, `Sidebar/`, `Settings/` | The three areas of the screen |
| `components/ui/` | Shared building blocks, based on shadcn |
| `components/ChatPanes.js` | Shows one chat, or two side by side |
| `context/` | Shared state: chats and projects, layout |
| `hooks/useChat.js` | Sending, stopping, regenerating and editing |
| `hooks/usePane.js` | The model and settings of one side |
| `lib/` | Prompt building, context trimming, chat grouping |
| `model/model.js` | The list of models |
| `models/` | Mongoose schemas |
| `styles/` | Tailwind, global styles and theme |
| `tests/` | Tests for `lib/`, run with `npm test` |

### API

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/chats` | GET, POST | List or create chats |
| `/api/chats/search?q=` | GET | Find chats by the text of their messages |
| `/api/chats/:chatId` | GET, PATCH, DELETE | Read, change or delete a chat |
| `/api/chats/:chatId/messages` | GET, POST | Read or save messages. `replaceFrom` first removes that message and all later ones |
| `/api/projects` | GET, POST | List or create projects |
| `/api/projects/:projectId` | PATCH, DELETE | Change or delete a project. Its chats are kept |
| `/api/generate-chat-completion` | POST, GET, DELETE | Start, follow or stop the answer of a chat |
| `/api/files` | POST | Read the text in a PDF or text file. Nothing is saved |
| `/api/vision` | GET | Which models can see images |
| `/api/import/claude` | POST | Add chats and projects that were read from a Claude export |
| `/api/backup` | GET, POST | Download a backup, or add what is missing from one |

The answer is a stream with one JSON object per line:

```json
{"type":"start","job":{"type":"answer"},"reasoning":"","content":""}
{"type":"reasoning","content":"The user wants"}
{"type":"content","content":"Hello"}
{"type":"saved","message":{},"chat":{}}
{"type":"done","notice":null}
```

The server saves the answer, so it is not lost when the page is reloaded or closed. `GET` with `?chatId=` follows an answer that is being written, and `DELETE` stops it.

## Files

- **Images** need a model that can see them. llama.cpp must load it with its matching `mmproj` file, see [the llama.cpp docs](https://github.com/ggml-org/llama.cpp/blob/master/docs/multimodal.md). The app asks the server which models can, and tells you when the chosen one can't. Images are made smaller before they are saved, and lose hidden details such as where a photo was taken.
- **PDFs and text files**, such as code, CSV and Markdown, work with every model, because only their text is sent. A scanned PDF has no text: send its pages as images. Save a Word document as PDF first.

A file must fit in the model's context, together with the chat and the answer. Of a longer file, the model gets only the beginning, and the message box says so.

A message can have up to 10 files. They are saved inside the chat, so backups include them, and deleting the chat deletes them. A chat holds about 15 MB.

## Backup and restore

**Back up chats**, below the chat list, downloads every chat, project and added model as one JSON file named `llamachat-backup-<date>.json`. Archived chats are included. Keep a copy on another drive. The file is not encrypted, so store it like the chats themselves, and never add it to git.

**Restore** reads such a file and adds the chats and projects that are missing. That includes ones you deleted after the backup. It never changes or removes what you have now, which means:

- To go back to an older version of a chat, delete the chat first, then restore.
- If you deleted a project but kept its chats, restoring brings the project back without them. Move them to it again.

It also works on another computer or with an empty database.

## Import from Claude

1. In Claude, [export your data](https://support.claude.com/en/articles/9450526-export-your-claude-data). The download link comes by email and expires after 24 hours.
2. Click **Import Claude chats**, below the chat list, and choose the ZIP. If the export came in parts, choose all of them together. The JSON files inside also work.

Titles, dates, messages, Claude's thinking, and projects with their instructions carry over. Artifacts become code blocks. Uploaded files are not in the export, so only their names are shown. Where a chat was edited or an answer was regenerated, the latest version is imported.

You can import a newer export later. New chats are added and changed ones are updated, but a chat you continued here is left as it is.

A long chat may not fit in your model's context. When you continue it, the model sees only the most recent part.

An export holds private chats, so never add it to git.

## Troubleshooting

**No answer arrives.** Open `http://127.0.0.1:8080/v1/models`. If it fails, fix llama.cpp first. If it works, check `LLAMA_CPP_URL`, and that the model's `key` matches an id in that list. Restart the app after changing `.env`.

**Chats do not load or save.** The app says so when it cannot reach MongoDB, and goes on by itself once it can. On Windows, start **MongoDB Server** in `services.msc`. If it does not start, or stops again, check that the disk is not full. If MongoDB does run, check `MONGODB_URI`.

**A new database field is not saved.** Restart the dev server. Mongoose keeps the old schema until then.

**Reasoning does not appear.** Turn on both **Thinking** and **Show reasoning**, start llama.cpp with `--reasoning-format deepseek`, and use a model that supports reasoning.

## Security

There is no sign-in: anyone who can open the app can read and delete every chat. So it opens only on the computer it runs on. Do not expose the app, MongoDB or llama.cpp to the internet.

To use it from other devices on a network that you trust, start it with `npm start -- -H 0.0.0.0` and open the IP address of this computer. To use a name instead, such as `my-pc.local`, add it to `ALLOWED_HOSTS` in `.env`, separated by commas, and build again.

An image from a website, in a message, loads only after you click it. Its address could carry text from your chat.

Chats go only to your MongoDB and llama.cpp servers. The page does load its fonts from Google Fonts.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contributing

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

Ideas that are not built yet: chat import from apps other than Claude, Docker setup, and user accounts.

## License

[MIT](LICENSE)
