# The assistant

The assistant answers from the facts you write. This is what happens to a question:

```mermaid
flowchart LR
  config[site.config.ts] --> site[Static site on GitHub Pages]
  visitor([Visitor]) --> site
  agent([AI agent]) -- reads --> llms[llms.txt: the facts]
  site --> ai[The AI layer]
  ai -- "no answer source, or it fails" --> facts[Answer from the facts]
  ai -. "only a source you add" .-> yours[Your own server and model]
```

Everything runs in the visitor's browser: no server, no key and nothing to pay. The site never holds a key or a prompt, and publishing stops if one of the common kinds of key turns up in it.

The assistant picks the fact that fits a question, names it, and makes nothing up. The facts are in [`site.config.ts`](../site.config.ts): see [Settings](settings.md).

## Asking a model of your own

What the assistant knows and how it answers lives in `src/ai/`, and the rest of the site reaches it only through `src/ai/index.ts`: lint refuses any other way in. It knows nothing of the page and opens no connection. It answers from the conversation and the facts in `site.config.ts`, and it is where you add more.

To let it ask something else, such as a language model, name an answer source in `ai.config.ts`:

```ts
import type { AnswerSource } from './src/public.ts';

const model: AnswerSource = {
  name: 'The model',
  async ask(turns, signal) {
    const response = await fetch('https://answers.example.com/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ turns }),
      signal,
    });
    if (!response.ok) throw new Error(`The server said ${response.status}`);
    return response.json();
  },
};

export const sources: readonly AnswerSource[] = [model];
```

A source is given the conversation, which ends with the question. It gives back `{ text, sources }`, where `sources` names the facts the answer rests on, or nothing when it has no answer. Sources are asked in order. One that fails, is too slow or gives back something else is named under the answer, and the facts answer instead. A question about a repository the weekly job found, or "what did I ask?", is answered on the page. Its text is still part of the conversation that later questions send to a source.

A source runs in the visitor's browser, so it can hold no key. Point it at a server of your own, which keeps the key and the prompt, and give that server the same facts: `llms.txt` has them.

A copy made before this layer may have named a proxy in `site.config.ts`. It is no longer asked, and the build says so. The example above posts the same `{ turns }` to `/ask` that the proxy took, so an answer source can point at a proxy that is still running.
