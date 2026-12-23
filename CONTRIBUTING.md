# Contributing to LlamaChat Studio

Thank you for helping. Bug reports, documentation fixes and small improvements are as welcome as new features.

Please be kind and patient, and keep criticism about the work, not the person.

## Report a bug or suggest an idea

Open an [issue](https://github.com/niiima/llama-chat-studio/issues/new/choose). Remove private chat text, passwords and connection strings from logs and screenshots first.

Report security problems as described in [SECURITY.md](SECURITY.md), not in a public issue.

For a large change, such as a new dependency, a database change or a redesign, open an issue before you write the code.

## Set up

Follow the [quick start](README.md#quick-start) with your own fork.

Use a separate database while you develop, so that you cannot damage your real chats:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/llamachat_dev
```

You do not need a large model. Any small GGUF model that llama.cpp can run will do, once it is listed in `model/model.js`. Leave your personal model entries out of the pull request.

## Make a change

1. Branch from `develop`, with a name like `feat/export-chats` or `fix/stop-button`.
2. Keep the change to one topic, and leave unrelated formatting alone.
3. Check it as described below.
4. Open a pull request against `develop`, and fill in the template. Add a screenshot for a visible change.

Write commit messages as an instruction: "Add chat export", not "Added export".

### Code

- The project is JavaScript with the Pages Router, not TypeScript or the App Router.
- Use the parts that exist: `components/ui/` for buttons and inputs, `lucide-react` for icons, and the `--app-*` colors.
- New components use Tailwind. Older ones use styled-components and can stay that way.
- Tailwind's global reset is left out on purpose, because it would change the older components.
- Put logic that does not need React in `lib/`.
- Give text from a user or a model `dir="auto"`, so that Persian and other right-to-left text reads correctly.
- Give icon buttons an `aria-label`, and make new controls work with the keyboard.

### Database

Existing chats must keep working. Give a new field a default, handle chats that do not have it, and restart the dev server after a schema change. If old data must be converted, explain how in the pull request.

### Dependencies

Add a package only when it clearly saves work, and say why in the pull request. Lock files are not committed in this repository.

## Check your change

Run both of these. GitHub runs them too when you open a pull request.

```bash
npm test
npm run build
```

Stop the dev server before you build. The tests need no database, model or `.env` file.

The tests are in `tests/` and cover the functions in `lib/`. Add one when you change what such a function does. Use made-up text in them, never a real chat. In files that a test imports, write the `.js` ending in imports, because Node.js needs it.

The screen, the API routes and the database have no automated tests, so try what your change touches:

- **Chat:** send, stop, regenerate, and edit an earlier message.
- **Two chats:** open a second chat to the side, send in both, and close one while it answers.
- **Saving:** reload the page and check that the chat and its settings are still there.
- **Sidebar:** pin, rename, archive, move and delete a chat.
- **Layout:** a narrow window, a resized sidebar, and a message in Persian or Arabic.

Say in the pull request what you tried and what you could not.

Contributions are accepted under the [MIT license](LICENSE) of this project.
