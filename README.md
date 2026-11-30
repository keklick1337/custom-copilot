<div align="center">

<img src="https://raw.githubusercontent.com/keklick1337/custom-copilot/master/assets/logo.png" alt="Copilot Custom Models Endpoint" width="120" />

# Copilot Custom Models Endpoint

**Bring any OpenAI‑compatible, Ollama, Anthropic, Gemini, or Z.AI endpoint to GitHub Copilot Chat.**

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Marketplace-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=keklick1337.keklick-copilot)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

</div>

---

This extension registers a **Language Model Chat Provider** for GitHub Copilot Chat. It lets
you add your own models — from a self‑hosted server, a cloud OpenAI‑compatible router, a local
Ollama install, or the native Anthropic / Gemini / Z.AI APIs — and use them directly inside the
Copilot Chat model picker, with full support for tools, vision, and reasoning/thinking output.

> **Bring Your Own Key (BYOK).** You supply the endpoint and API key; nothing is proxied
> through any third party. A built‑in privacy default disables VS Code telemetry on first run
> so the names of the models/providers you use are not reported.

## ✨ Highlights

- **Six API modes** — `openai` (Chat Completions), `openai-responses`, `ollama`,
  `anthropic`, `gemini`, and `zai` (Z.AI / Anthropic‑compatible with Bearer auth).
  One `apiMode` switch per model picks the adapter.
- **Visual configuration panel** — a dedicated activity‑bar sidebar to add providers,
  fetch models, and tune parameters without hand‑editing JSON.
- **40+ provider presets** — grouped picker (First‑party, GLM / Z.AI, Aggregators, Regional
  clouds, Local / self‑hosted) covering OpenAI, Anthropic, Gemini, xAI, OpenRouter, Nous
  Portal, HuggingFace Router, Vercel AI Gateway, Groq, Together, Fireworks, DeepInfra,
  Novita, Nebius, NVIDIA NIM, DeepSeek, DashScope/Qwen, Moonshot, Mistral, Perplexity,
  Cerebras, StepFun, Xiaomi MiMo, ModelScope, SiliconFlow, Upstage, GMI, Arcee, Ollama
  (local + cloud), LM Studio, vLLM, llama.cpp, SGLang, and more. Each preset auto‑fills the
  base URL and `apiMode`; a custom URL can always be typed instead.
- **Automatic capability detection** — when you fetch models from a `/v1/models` endpoint,
  vision, tool‑calling, context length, and reasoning are inferred from the endpoint fields,
  with sensible model‑id heuristics and safe fallbacks.
- **Tools, vision & thinking** — function calling (including parallel tool calls), image
  input, and reasoning/“thinking” blocks are surfaced in Copilot Chat where the model
  supports them. Streaming assembly is per‑tool‑call‑index, so parallel tool calls are
  emitted correctly.
- **Context‑usage circle** — token usage reported by your provider (prompt/completion/
  cached/reasoning tokens, per protocol) feeds Copilot Chat's context‑usage indicator, so
  the circle next to the chat input populates for custom models just like for Copilot's own.
- **Reasoning‑effort normalization** — `reasoning_effort` is clamped onto each provider's
  supported vocabulary (never escalating cost; ported from hermes‑agent): the
  OpenAI‑compatible wire tops out at `max`; Z.AI GLM‑5.2 accepts `high`/`max`, GLM‑5.3
  `low`–`max` (`xhigh` → `max`, and "off" becomes `low` because 5.3 can't disable thinking),
  older GLM only get the `thinking` toggle; DeepSeek, Kimi K2/K3 and Ollama Cloud get their own
  vocabularies; Groq gets `default`; Gemini 3 maps to `thinkingLevel`; Claude 4.6+ uses
  adaptive thinking with `output_config.effort`. Thinking budgets are validated against output
  ceilings (Anthropic `max_tokens` is raised to `budget + 4096`; Gemini `maxOutputTokens` to
  65535 when thinking is on) so a model never "thinks past its tokens" and 400s.
- **Multi‑turn thinking that survives tool calls** — Anthropic thinking signatures and
  redacted blocks, Gemini `thoughtSignature`s, OpenRouter `reasoning_details` and Responses
  encrypted reasoning are kept with the chat history and replayed to the same model, so
  agent‑mode tool loops with thinking enabled keep working. Reasoning is echoed back
  automatically only where the provider requires it (DeepSeek, Kimi, MiMo).
- **Robust streaming** — in‑stream errors are surfaced instead of silently truncating;
  output‑limit / content‑filter stops are shown in the answer; an empty response becomes a
  retryable error; parallel tool calls are assembled correctly even when a server reuses the
  same index; orphaned tool calls (e.g. after cancelling) are repaired for strict APIs;
  `Retry‑After` is honored.
- **Skills manager** — browse and install Copilot skills (SKILL.md folders) from catalogs,
  import from a URL/file, edit, and delete; every file of a skill is security‑scanned
  before it is written, with a configurable policy (block / warn / off).
- **Multi‑provider & multi‑config** — group models by provider with per‑provider API keys,
  and define the same model id multiple times with different settings via `configId`.
  Duplicate ids are auto‑assigned a numeric `configId` (`::1`, `::2`, …) when added
  through the configuration UI, and a one‑time migration assigns them to existing
  duplicates on first launch.
- **Multi‑key load balancing** — a provider can hold a pool of API keys (one per line);
  requests are balanced round‑robin, failing keys rotate silently and are temporarily
  benched, benched keys rejoin automatically as their error score decays.
- **Remote key sources** — instead of inline keys, point a provider at a file or URL that
  returns a key list; it is fetched fresh on every request so rotated keys are picked up
  automatically.
- **Proxy support everywhere** — route ALL provider traffic (chat, model discovery, key
  tests, commit generation, remote key fetches) through `socks5://`, `socks5h://`,
  `http://`, or `https://` proxies, globally (`customcopilot.proxyUrl`) or per‑model
  (`proxyUrl`). SOCKS5h (remote DNS) is auto‑normalised to SOCKS5; `direct` / `none`
  forces a direct connection even when a global proxy is set.
- **Git commit messages** — generate SCM commit messages from your own model, in any API
  mode (including Gemini and Z.AI).
- **Persistent chat sessions** — keep and restore your chat history across full VS Code
  restarts (`chat.restoreLastPanelSession`), even when using Copilot without a GitHub account.
- **Chat Generator** — turn one prompt template into many Copilot chats at once: substitute a
  per‑line value (`[REPLACE_THAT]`) or JSONL patterns (`[KEY]`), pick the mode and model, and
  launch the sessions sequentially or in parallel.
- **Per‑model control** — base URL, proxy, User‑Agent (with presets + 🎲 random), headers,
  extra body params, temperature, top‑p/k, penalties, reasoning effort, thinking budget,
  request delay, and retry.
- **Cross‑vendor model compatibility** — model ids are namespaced with a `provider:index:`
  prefix internally so they never collide with or hide built‑in Copilot models of the same
  name (e.g. your `claude-opus-5` and Copilot's `claude-opus-5` both appear in the picker).
- **Fetch‑model search filter** — when fetching 500+ models from an API, a live search box
  filters the results by substring (e.g. type `glm` to see only GLM models).
- **Local token counting** — usage is estimated locally with the bundled `o200k_base`
  tokenizer; a failed tokenizer init retries instead of silently reporting 0 forever.
- **Privacy‑conscious logging** — full conversation dumps require an explicit opt‑in
  (`customcopilot.logMessageContent`); header values are masked denylist‑by‑default in the
  curl‑reproduction debug output, so custom auth headers never leak into logs.

## 📦 Requirements

- VS Code **1.134.0** or newer.
- GitHub Copilot Chat installed.
- An endpoint URL and (usually) an API key.

> **ℹ️ Proposed API note.** This extension uses the `chatProvider` proposed API.  VS Code logs a
> warning (`CANNOT USE these API proposals 'chatProvider'`) if the extension isn't in VS Code's
> pre-approved allowlist, but this is **non-blocking** — the extension only uses the proposed API
> for model registration, not for the gated enhanced capabilities (`editTools`, `isDefault`,
> `requiresAuthorization`).  Models appear in the picker and chat works normally without any
> extra flags.  If you want to silence the warning, launch with:
>
> ```
> code --enable-proposed-api=keklick1337.keklick-copilot
> ```

## 🚀 Install & First Run

1. Install **Copilot Custom Models Endpoint** from the Marketplace (or `code --install-extension extension.vsix`).
2. Open the **Custom Copilot** view from the activity bar (the sidebar icon) to open the
   configuration panel.
3. Add a provider: pick a **preset** from the grouped Quick‑Setup dropdown (or type a custom
   base URL), then fetch the model list or add models manually.
4. Set the provider's API key when prompted, or run **Custom Copilot: Set API Key For Source**
   from the Command Palette.
5. In Copilot Chat, open the model picker → **Manage Models…** → choose **CustomCopilot**, and
   enable the models you want.

> **Using Copilot Chat without a GitHub account.** This extension registers BYOK (Bring Your
> Own Key) models, which normally lets you use Copilot Chat while signed out of GitHub.  On
> first launch, the extension attempts to create provider groups in VS Code's language-models
> config automatically (via the `lm.addLanguageModelsProviderGroup` command).  If that fails
> (e.g. the command isn't available in your VS Code version), you can do it manually: in
> Copilot Chat → model picker → **Manage Models…** → select one of the Custom providers →
> **Configure** → enter the base URL → save.  Once a provider group exists, the "Sign in to
> use Copilot" gate disappears and you can chat with your own models without a GitHub account.

## 🛠 Configuration UI

The configuration panel is a webview hosted in its own activity‑bar container. From it you can:

- **Providers** — add/edit providers, set base URL / proxy / User‑Agent, and **Fetch from API**
  to import models (capabilities are auto‑detected). When adding a new provider, pick from
  40+ **built‑in presets** grouped by category (First‑party, GLM / Z.AI, Aggregators, Regional
  clouds, Local / self‑hosted) that auto‑fill the base URL and `apiMode` — or type your own URL.
- **API keys** — paste keys inline (one per line to load‑balance a pool) or point at a
  **file/URL key source** fetched fresh per request. A **Test keys** button sends a probe
  request with each key and shows per‑key ✓/✗.
- **Proxy** — configure a global proxy (`customcopilot.proxyUrl`) or per‑model proxy
  (`proxyUrl` on a model entry). Supports `socks5://`, `socks5h://` (remote DNS, auto‑normalised
  to SOCKS5), `http://`, and `https://` schemes; `direct` opts a model out of the global proxy.
- **Global Settings** — toggle privacy‑ and persistence‑related options:
  - **Use Copilot Chat without a GitHub account** — since this extension registers BYOK
    models, Copilot Chat works while signed out of GitHub out of the box; no extra setting is
    needed. The toggle also sets VS Code's experimental `chat.allowAnonymousAccess` (hidden,
    experiment‑gated, may be unavailable in some VS Code versions) for advanced scenarios.
  - **Save & restore chat sessions across restarts** (`chat.restoreLastPanelSession`) — keep
    your last chat after VS Code is fully restarted, even without a GitHub account.
  - **Disable telemetry** (`telemetry.telemetryLevel`), which is also set off on first run.
  - **Automatic chat retries** (`customcopilot.chatRetries` / `chatRetryInterval` /
    `chatRetryJitter`) — auto "Try Again" on failed requests; `0` off, `-1` infinite, or a
    max attempt count with optional jitter.
  - **Background agents** — every `customcopilot.subagent.*` setting: limits (concurrent agents,
    rounds, nesting depth, starts per turn, auto-compact threshold), chat flow (pause, report
    posting, idle time), command approval, terminals, worktree folder and
    symlinks, fallback model — plus **Agent map**, **New agent type…** and **Remove unchanged
    worktrees** buttons.
  - The page is organised in collapsible categories (Privacy & account, Chat, Background agents,
    System prompt, Diagnostics) with a search box; it adapts to a narrow sidebar or a wide panel.
- **Git Commit Settings** — pick the model and language used for commit‑message generation.
- **Chat Generator** — generate and launch many chats from a single prompt template (see below).
- **User‑Agent presets** — a dropdown of common desktop/mobile User‑Agent strings plus a
  🎲 button to pick one at random; the default is a Mozilla/Chrome string.
- **Import / Export** — move your provider/model configuration in or out as JSON.

You can also edit everything directly through VS Code Settings under the `customcopilot.*`
namespace (see **Settings reference** below).

## 🔀 API Modes

Set `apiMode` per model to select the protocol adapter:

| `apiMode` | Endpoint | Notes |
|---|---|---|
| `openai` *(default)* | `POST {baseUrl}/chat/completions` | Standard OpenAI Chat Completions. Usage stats requested via `stream_options.include_usage` (automatically dropped for servers that reject it). Z.AI hosts get GLM `thinking` / `reasoning_effort`; OpenAI / GPT‑5 / o‑series get `max_completion_tokens`. |
| `openai-responses` | `POST {baseUrl}/responses` | OpenAI Responses API; reasoning summaries, stateful `previous_response_id` reuse with automatic fallback for gateways that don't support it. |
| `ollama` | `POST {baseUrl}/api/chat` | Local Ollama; API key optional. `context_length` is sent as `num_ctx` (otherwise Ollama silently truncates to its small default window); `think` supports gpt‑oss levels. |
| `anthropic` | `POST {baseUrl}/v1/messages` | Native Anthropic Messages API; strict role alternation and tool_use/tool_result pairing enforced, signed thinking replayed, prompt caching for Claude, `anthropic-beta` interleaved thinking on api.anthropic.com. |
| `gemini` | `POST {baseUrl}/v1beta/models/{model}:streamGenerateContent?alt=sse` | Native Google Gemini API; tool schemas sanitized to Gemini's Schema subset, thought signatures preserved, Gemini 3 call ids and multimodal tool results. |
| `zai` | `POST {baseUrl}/v1/messages` | Z.AI / Zhipu Anthropic‑compatible endpoint (Bearer auth); GLM `thinking` enabled/disabled (sent explicitly — server default is on), GLM‑5.2/5.3 effort via `output_config.effort`, per‑model GLM output ceilings, plan‑cap errors (1304/1308–1311/1313) fail fast or rotate keys. |

Each mode converts messages, tools, images, and thinking blocks to the provider's native
format, and reports token usage back to Copilot Chat.

### ⚡ Anthropic prompt caching

For Claude (and MiniMax‑M2) models on `anthropic` / `zai`, the extension places
[`cache_control`](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
breakpoints (max 4) on the last tool definition (api.anthropic.com), the system prompt and the
latest messages, so agent loops re-read the cached prefix (~10% of input price) instead of
re-sending it. Thinking and empty blocks are never marked; one-shot requests (e.g. commit
messages) skip caching.

- Global TTL: `customcopilot.promptCacheTtl` — `5m` (default), `1h` (2x write price, better for
  long pauses) or `off`.
- Per model: `"prompt_cache": "5m" | "1h" | "off"` (an explicit TTL also enables caching for other
  Anthropic‑compatible models and the tools breakpoint on third‑party gateways).
- A top‑level `cache_control` in `extra` switches to Anthropic *automatic* caching and disables
  the explicit breakpoints.
- Cache reads/writes are counted in the reported prompt tokens (`cached_tokens`).

### 🚀 Anthropic fast mode

`"fast_mode": true` on an `anthropic` model sends
[`speed: "fast"`](https://platform.claude.com/docs/en/build-with-claude/fast-mode) — up to 2.5x
output tokens/s at premium pricing (Claude Opus 5.5; Opus 5 / Opus 4.8 research preview, the
`fast-mode-2026-02-01` beta header is added automatically). When the fast-mode rate limit or
capacity is hit (429/529) the request is retried at standard speed immediately. Fast and
standard requests do not share prompt‑cache prefixes.

### 🎚️ Effort level & context size in the chat model picker

Like Copilot's own models, every custom model exposes **Effort Level** and **Context Size**
right in the chat model picker — no settings edit needed:

- **Effort Level** — only the levels the model accepts (Claude adaptive low…max / xhigh,
  GLM‑5.2 off/high/max, GLM‑5.3 low…max, Gemini, OpenAI reasoning models…). "Off" disables
  thinking where the model allows it. The choice overrides `reasoning_effort` for that chat.
- **Context Size** — 100 % / 75 % / 50 % / 25 % of the model window (1M → 1M / 750K / 500K /
  250K). Copilot's agent budgets and compacts the conversation to the chosen size, so smaller
  sizes keep requests cheaper and faster.

### 🖼️ Smart image downscaling

Screenshots and attachments whose long edge exceeds `customcopilot.imageMaxDimension`
(default 2048 px) are downscaled (area-average, no aliasing on text) and re-encoded as JPEG
(PNG kept when it has transparency) before being sent — including images in tool results, which
Copilot does not resize. A 4K screenshot no longer eats the context window on GLM vision.
Per model: `image_max_dimension` (`0` = send unchanged). Results are cached per image.

### 🤖 Background subagents (`#delegate`)

`#delegate` starts a **subagent**: its own tool loop in a **fresh context**, on **exactly the model
selected in the chat** (like VS Code's built-in `runSubagent`) — the same config, even when several
configs share one model id (e.g. five `glm-5.3` with different settings are told apart by their
`provider:idx:id::configId` identifier). Unlike `runSubagent`, it runs in the
**background** (Claude Code style): the call returns immediately with the agent id and the main
agent keeps working or talking to you while one or several agents run in parallel.

Everything goes through **one tool**, `#delegate` (`customcopilot_delegateTask`), with an
`action` — so a model that can start agents can always wait for them, even when Copilot hides
extra tools behind tool groups:

| `action` | What it does |
|---|---|
| `start` *(default)* | Start an agent (`task`, `name` — a 3–7 word title, `expectedOutput`, optional `model`, `allowWrite`, `maxSteps`; `background: false` waits for the report). Placeholder / test tasks are rejected. |
| `wait` | **Block** until an agent finishes or sends a message, then return the reports (`ids`, `timeoutSeconds`; `0` = only read). |
| `status` | Agents as a tree (status, activity, context, rounds); with `id` — full details and report. |
| `message` | Message a running agent (`id`, `message`); read at its next round. Subagents message `main` or **each other**. |
| `stop` | Stop an agent and its sub-agents (`id` or `all`). |
| `resume` | Continue a finished/stopped agent with a follow-up `message` — it keeps its **full previous conversation**. |

The same operations also exist as separate tools (`#agents`, `#agentMessage`, `#waitAgents`,
`#stopAgent`, `#resumeAgent`).

**How reports reach the main agent** when an agent finishes:

1. The main agent is blocked in `#waitAgents` (only when chat pausing is off, or for agents that
   do not post to the chat) → it wakes up at once with the report.
2. The main turn is still running (it is busy with other work) → a short notice is added to
   its next model request (our models) until it reads the report with `#waitAgents`.
3. The main turn has ended → after `customcopilot.subagent.autoResumeIdleMs` of idle time the
   report is **posted as a new message to the chat session that started the agent**, so the main
   agent starts working again (`customcopilot.subagent.autoResume`, on by default). If that session
   is not the focused one, it is opened first; your unsent draft in the input box is kept. The post
   waits until the main turn has really ended (its last model response called no tools), so it never
   cancels a tool confirmation the chat is waiting for. Agents you stop yourself are not reported this way
   (their state stays readable in the agent list). The post shows up as a **📨 Background agent
   report** message with each agent's report. If the chat is busy at that moment it is queued like a
   message you typed. If you pressed **Stop** in the chat (VS Code then holds your queued messages and
   would ask *"You already have pending requests"*), the report is not posted by itself — a
   notification offers **Post report to chat** instead.

**Agent map.** **Show Agent Map** (status-bar item, the Background Agents view title, or the
command palette) opens a live map like Claude Code's: each chat that started agents is a root
(title, model, tokens in context), its agents and their sub-agents branch to the right with a
status dot, duration and tokens. Agents get a readable title even when the model gives no `name`
(derived from the task, skipping boilerplate like "Repo …, Read AGENTS.md first"). Click an agent to
open its own **details tab** — status, model, duration, tokens, context and rounds (with bars),
parent / sub-agent links, report, task and the **full work log** (replies, every tool call with its
result, messages received, compactions; thinking on demand) — with **Stop**, **message** and
**Resume** right there.

**The chat pauses while agents work** (`customcopilot.subagent.pauseChat`, on by default). In the
turn that started background agents, the extension itself holds back every call that would only
wait for or poll them — `wait` / `status`, `sleep` / `echo` commands, todo updates — so the model
cannot keep the chat busy: the turn ends with a **⏸ Chat paused** note listing the running agents
(a text-only answer also ends Autopilot). Real work and starting more agents still go through, and a
`wait` call returns at once instead of blocking. When an agent finishes, its report is posted into
the chat as a new message and the main agent continues the user's task from it. Sub-agents behave
the same way one level down: an agent whose own sub-agents are still running goes to sleep (no model
requests) and wakes up when a sub-agent's report lands in its inbox.

**Agent types** (`subagentType`, like Claude Code): `general-purpose` (default — research and
multi-step work, edits with `allowWrite`), `Explore` (fast **read-only** codebase search; say
"quick", "medium" or "very thorough" in the task) and `Plan` (**read-only** architect: a step-by-step
plan plus the critical files). **Custom agents** are Markdown files with YAML frontmatter in
`<workspace>/.claude/agents/*.md`, `<workspace>/.github/agents/*.agent.md` or `~/.claude/agents/*.md`
— `name`, `description` (when the main agent should pick it), `tools` (without Edit/Write the agent is
read-only; exact VS Code tool names restrict its tools), `disallowedTools`, `model` (`inherit` or a
model id/name), `maxTurns`, `isolation: worktree`; the body is its system prompt. They are re-read on
change; **New Custom Agent Type…** (Background Agents view `…` menu) creates one from a template.
`{"action": "types"}` lists all types.

**Isolated worktrees** (`isolation: "worktree"`): the agent gets its own git worktree — a separate
working copy on branch `worktree-agent-<id>-<rand>` under `customcopilot.subagent.worktreeDir`
(default `.worktrees/`, added to `.git/info/exclude`, never to a tracked file) — so its edits never
touch your checkout; write tools are on there without the usual confirmation. Its file tools re-root
paths of your checkout into the worktree and refuse anything outside it; workspace read tools get
their paths re-rooted too; sub-agents it starts work in the same worktree. Folders listed in
`customcopilot.subagent.worktreeSymlinks` (e.g. `node_modules`) are symlinked in, git-ignored files
listed in a `.worktreeinclude` file (e.g. `.env`) are copied in. When the agent finishes, an
**unchanged worktree is removed** with its branch; otherwise its path, branch and change summary are
attached to the report, and the agent's details tab (or the tree view's context menu) offers **Apply
to workspace** (as uncommitted changes, all or nothing — it is checked first and refused if your
files changed in between; nothing is ever committed), **Open in new window** and **Remove
worktree**. While an agent works, its worktree is `git worktree lock`ed, so cleanups — including
those of other VS Code windows on the same repository — never touch it; unchanged agent worktrees
left by a previous window are cleaned up at startup. A worktree started from a sub-folder or from a
linked worktree applies back to that checkout.

**Recommended prompt addition** (`customcopilot.recommendedPrompt`, on by default — a checkbox in
Global Settings → System prompt, with a preview of the exact text). In agent mode the main chat's
system prompt is the one **Copilot** assembles for the model family; this adds the extension's
recommended part to it so any model works like Claude Code: read before editing, change only what
was asked, diagnose failures instead of retrying blindly, ask before destructive or shared-state
actions, dedicated tools over shell commands, independent tool calls in parallel, concise answers —
and, when the delegate tool is available, the **background-agents guide**: agent types, every agent
action with JSON examples, how to brief an agent like a colleague, the *start → end turn → report*
flow with an example, never invent an agent's result. Model-agnostic, static (prompt-cache friendly,
≈2–3k tokens), applied after the prompt override, only to requests with tools.

**Prompts.** Every subagent gets a real system prompt (our provider moves it into a system message):
its type's prompt, access/limits, how to coordinate with other agents, notes (absolute paths, concise
report, record what matters before compaction), its worktree and an environment block (folders, git
branch, platform, shell, date, model). The main chat's system prompt gets a **background-agents
guide** whenever the delegate tool is available — agent types, when (not) to delegate, how to brief
an agent like a colleague, never invent an agent's result, the chat pause (part of the
recommended prompt addition above).

**Same tools as the chat.** Agents get the workspace tools the main chat has enabled in its tool
picker (MCP and extension tools follow the picker; Copilot's own read tools are always included):
read/search tools (recognised by name) for every agent, all other tools only with write access.
Copilot's own edit/terminal tools only work inside Copilot's agent loop, so agents use their own
edit / create / terminal tools instead.

**In the chat.** The delegate call's line in the chat shows the agent with its type and **Details ·
Stop · Agent map** links.

**Terminals and approvals.** Every agent runs shell commands in **its own VS Code terminal**
("Agent a7 …", via shell integration), so you can watch what it executes. Read-only agents may
only use non-modifying commands. Commands need approval through a non-modal notification —
**except when the chat runs in Autopilot** (or VS Code's global tool auto-approve is on); see
`customcopilot.subagent.autoApproveCommands` (`autopilot` / `always` / `never`) and
`customcopilot.subagent.commandsInTerminal`.

**Tools.** Subagents get read-only workspace tools (search, read, list, diagnostics, …) by
default. With `allowWrite` (the user confirms when the agent is started) they also get their own
write tools: **edit file** (exact string replace), **create file** — both confined to the workspace
folders — and **run command** (every command is confirmed in a dialog, with a *Run all from this
agent* option; output and exit code are returned, with a timeout). Copilot's own edit/terminal tools
are not used by agents: they only work inside Copilot's own agent loop. Background agents run
detached from the chat request, so their tool calls don't appear in (or interrupt) your chat; any
confirmations come as dialogs. Foreground agents (`background: false`) run inside the live request.

The **Background Agents** view in
the extension's sidebar shows the agents as a **tree of who started whom** with status, context
usage and rounds, plus inline **Stop / Resume / Details** buttons. A status-bar item shows running
agents and unread reports; **hover it** for the same tree with **Stop / Resume / Details** links, or
click it / run **Show Background Agents**. `customcopilot.subagent.maxConcurrent` limits the agents
running at once.

**No round limit by default** (like Claude Code, where the built-in agents have no `maxTurns`):
an agent works until its task is done — its context is auto-compacted when it fills up. Guards
instead of a budget: a **loop detector** (the very same tool call 3× in a row → the agent is told to
change approach, 6× → it must write its report; waiting on its own sub-agents does not count) and a
**safety cap of 500 rounds**. A cap can still be set per agent (`maxSteps`), per custom agent type
(`maxTurns` in its frontmatter) or for all agents (`customcopilot.subagent.maxSteps`, `0` = no limit). **Which model an agent uses:** exactly the chat's selected model (same provider and config,
e.g. `zai:1:glm-5.3::fast`); a sub-agent uses its parent's. If VS Code does not pass the chat's model
to the tool, the model of the chat's last request is used. A `model` hint from the agent only picks
another model **of the same provider** (`fast`, or a name) — another provider needs its exact id —
so agents never silently land on an unrelated provider. `customcopilot.subagent.model` is only the
last fallback. The start message says which model was chosen and why when it is not the chat's own.
**Loop protection.** The main chat can start at most `customcopilot.subagent.maxStartsPerTurn`
agents per turn (default 6), and after 3 consecutive turns started by auto-posted reports (no
message from you in between) newly started agents no longer auto-post (their reports stay readable
with `{"action": "wait"}`) — so a model can't fall into an endless *agent → report → new agent* loop. The tool descriptions tell the model when **not** to delegate
(trivial lookups, tests of the tool, reacting to an agent update).

Agents live in memory: reloading the window stops them.

### ⏰ Scheduled wake-ups & reminders

Like Claude Code's `ScheduleWakeup` / cron: the **`#schedule`** tool
(`customcopilot_scheduleWakeup`) lets the chat agent post a prompt into **this chat later** — once
(`delaySeconds`, or `at` "14:30" / an ISO date-time) or **repeatedly** (`everySeconds`, optional
`maxRuns`) — and continue from it. Typical uses: check a CI run / deploy / long build after a delay
matched to it, "remind me…", "check again in an hour", "every morning triage new issues". It is not
for waiting on background agents (their reports arrive by themselves).

- A due wake-up is posted as a **⏰ Scheduled wake-up** message once the chat is idle (never in the
  middle of a turn); if you pressed **Stop**, a notification asks first (Post now / Snooze / Cancel).
- Wake-ups **survive a window reload**. Ones that came due while VS Code was closed are offered
  (*Run now* / *Show* / *Dismiss*); recurring ones skip the missed runs.
- **See and manage them**: the **Scheduled** view in the extension sidebar (countdowns, history,
  inline *Run now* / *Cancel*, *Snooze* / *Edit* in the context menu, **+** for a new reminder), the
  **Schedule** panel (timeline with live countdowns, *Run now / +10 min / +1 hour / Edit / Cancel*,
  history, a form to add reminders) and a **status-bar clock** with the next wake-up (hover: run /
  snooze / cancel links). In the chat, the tool call shows *Run now · Cancel · Schedule* links.
- **Loop guards**: the agent's earliest wake-up / shortest interval is
  `customcopilot.schedule.minDelaySeconds` (60 s), at most `customcopilot.schedule.maxPending`
  pending (20), and after `customcopilot.schedule.maxChain` (25) automatic turns in a row (wake-ups,
  agent reports) without a message from you it may not schedule more. `customcopilot.schedule.enabled`
  pauses firing. All of these are in Global Settings → *Scheduled wake-ups*.

### 🟦 Z.AI / GLM extras

- **Images and GLM's server-side `analyze_image`.** A model with native vision (GLM-4.6V, GLM-5V …,
  *Vision: true*) always gets images directly. For a text-only GLM the Z.ai server would run its own
  built-in `analyze_image` tool; that is now an explicit per-model option — **Z.ai analyze_image**
  in the model form (`zai_analyze_image`, off by default). Off: images are not sent to text-only GLM
  models (a short note replaces them). On: the model is offered image input and the server reads
  the images. Either way the server's built-in tool rounds (`analyze_image`, `webReader`, …) are
  handled properly (ported from ZCode): the "🌐 Z.ai Built-in Tool …" / "Output: …" markdown copies
  no longer end up in the answer, the call and its result are shown in the thinking block, and the
  next request replays them as a real tool_use / tool_result pair — so the model no longer imitates
  tool calls in plain text.
- **GLM-5.4** (Nov 2026): 1M context, 128K output and native vision are known without any
  settings; it uses the 5.3 thinking wire (efforts low..max, "off" sent as enabled + low). Its
  preserved thinking is on by default, so on Z.AI hosts (OpenAI-compatible mode) the reasoning
  is echoed back as `reasoning_content` (`include_reasoning_in_request: false` turns that off); the
  Anthropic-compatible mode already replays its signed thinking. A GLM vision model with `vision` unset
  is treated as vision-capable, so its images are never stripped.
- Thinking signatures the endpoint rejected once ("bound to a different conversation") are
  remembered and left out of later requests, instead of every request failing once and retrying.

- **Show Z.AI Coding Plan Quota** command: plan level, 5‑hour / weekly prompt usage and
  MCP quota with reset times, per stored key.
- **Quota in the status bar**: while a Z.AI / BigModel model is active (or at startup, when
  exactly one Z.AI provider is configured) the Custom Copilot status-bar item shows the prompt
  limits — `5h 12% · wk 40%` — and its tooltip a table with every limit, what is left and when it
  resets (↻ Refresh / Details links). Only for a provider with a single stored key and no remote
  key source; cached for a minute, refreshed every 5 minutes while the window is focused, the
  item turns red at 95%. Toggle: `customcopilot.zaiQuotaStatusBar` (Global Settings → Diagnostics).
- Transient business errors inside a streamed 200 response (1302/1303/1305/1312/1234,
  `network_error`, overloaded) are retried once before anything is shown.
- `retry-after-ms` / `retry-after` honoured up to 5 minutes, `x-should-retry: false` respected,
  local backoff has jitter.

### 🔁 Protocol fixes (ported from hermes-agent)

- **Anthropic / Z.AI:** a request that declares no tools but carries tool history (a tools-free
  summary or utility request over an agent chat, a replayed Z.ai built-in tool round) sends that
  history as plain text — `tool_use` / `tool_result` blocks without `tools` are a hard 400.
- **Gemini:** tool calls are held until the finish reason is known; a reply cut off by
  `MAX_TOKENS` / safety no longer runs a truncated or blocked call.
- **Responses API, GPT-6.2+:** the system prompt goes as a leading `developer` input item instead
  of top-level `instructions` (which GPT-6.2+ bills uncached every turn). Stateful
  (`previous_response_id`) requests and xAI keep `instructions`.
- **Gemini thinking levels:** Gemini 3.5 Flash-Lite keeps an explicit `minimal`; Gemini 4 Carbon
  tops out at `high` (only Hydrogen / Neon take `xhigh`); `gemini-*-latest` aliases use
  `thinkingLevel` (off → `low`) instead of a thinking budget.
- **Key rotation:** a 429 saying the plan's usage limit is spent (`usage_limit_reached`,
  "usage limit reached") benches the key at once instead of retrying it.
- **Responses replay:** assistant text is replayed byte-exact (no trimming), so the prompt-cache
  prefix stays intact.
- **Context windows:** NanoGPT's model list is read with `?detailed=true` (its plain list has no
  windows); Grok 4.x windows follow docs.x.ai when the endpoint reports none.

### 📏 Context windows

Anthropic `/v1/models` listing reads `max_input_tokens` (context window, e.g. 1M) and
`max_tokens` (output cap, e.g. 128K) plus `capabilities.image_input`. When an endpoint omits them
(compat gateways) — or a configured model has no `context_length` — known family windows are
used: Claude 4.6+ / 5.x / Fable / Mythos → 1M, older Claude → 200K, GLM per version (5.2–5.4 → 1M), Grok 4.x per docs.x.ai.

## 👥 Multi‑Provider

`owned_by` (aliases: `provider` / `provide`) groups models by provider. Each provider gets its
own API key stored as the secret `customcopilot.apiKey.<providerLowercase>`. Use
**Custom Copilot: Set API Key For Source** to set them. There is no global/default API key —
every model authenticates with its provider's key.

```jsonc
"customcopilot.models": [
  {
    "id": "Qwen/Qwen3-Coder-480B-A35B-Instruct",
    "owned_by": "modelscope",
    "context_length": 256000,
    "max_tokens": 8192
  },
  {
    "id": "qwen3-coder",
    "owned_by": "iflow",
    "baseUrl": "https://apis.iflow.cn/v1",
    "context_length": 256000,
    "max_tokens": 8192
  }
]
```

## 🔑 Multi‑Key Load Balancing & Remote Key Sources

A provider can hold **multiple API keys** — enter one key per line in the **API Key(s)** field
of the configuration UI (they are stored newline‑separated under the same
`customcopilot.apiKey.<providerLowercase>` secret, so a single key keeps working unchanged).

When more than one key is present, every chat request is balanced across the pool:

- Requests are spread round‑robin over the healthiest keys.
- If a key errors (rate limit, auth, network, 5xx) the request silently rotates to another key —
  no error is surfaced while a healthy key remains.
- Failing keys accumulate an error score and are **temporarily benched** once they get much worse
  than the others; the score decays over time so a benched key automatically rejoins.
- The **Chat Generator** runs in parallel across the pool, distributing load over all keys.

Alternatively, set a **key source** (a file path or URL returning a key list). The source is
fetched fresh on every request — rotated keys are picked up automatically without reloading
VS Code — and requests to the source itself also honour the proxy configuration.

When you **Fetch models** for a multi‑key provider, only the models available on **every** key are
shown (the intersection), and a per‑key ✓/✗ summary reports which keys authenticated.

## 🧩 Multi‑Config (same model, different settings)

Use `configId` to register the same model id with different settings. Each entry appears
separately in the model picker as `<id>::<configId>`.

When you add a model through the configuration UI whose `id` already exists, a `configId` is
**auto‑generated** (`1`, `2`, …) so you don't have to set it manually. Existing duplicates in
your config are migrated automatically on first launch after updating the extension.

```jsonc
"customcopilot.models": [
  {
    "id": "glm-4.6",
    "configId": "thinking",
    "owned_by": "zai",
    "temperature": 0.7,
    "thinking": { "type": "enabled" }
  },
  {
    "id": "glm-4.6",
    "configId": "no-thinking",
    "owned_by": "zai",
    "temperature": 0,
    "thinking": { "type": "disabled" }
  }
]
```

→ `glm-4.6::thinking` and `glm-4.6::no-thinking` both appear in Copilot Chat.

> **Cross‑vendor compatibility:** Model ids returned to VS Code carry a `provider:index:`
> prefix internally (e.g. `zai:0:glm-4.6`) so they never collide with built‑in Copilot models
> of the same name. The prefix is transparent — the picker shows the display name, and the
> API receives the bare `id`.

## 🧠 Thinking & Reasoning

Per‑model fields control chain‑of‑thought behaviour across all adapters:

- `enable_thinking` / `thinking: { "type": "enabled" | "disabled" | "adaptive" }` /
  `reasoning_effort: "none"` — on/off preference, resolved in that order. Leaving all of
  them unset keeps the provider default (Z.AI GLM thinks by default — pick **None** in the
  effort list to turn it off).
- `thinking_budget` — token budget for reasoning (Anthropic `budget_tokens`, Gemini
  `thinkingBudget`).
- `reasoning_effort` — effort level, **automatically clamped** to each provider's supported
  vocabulary so an unsupported value never 400s: OpenAI‑compatible wire (`minimal`…`max`),
  GLM‑5.2 (`high`/`max`), GLM‑5.3 (`low`–`max`), Groq (`default`), Gemini 3
  (`thinkingLevel` low/medium/high, stricter for Pro).
- Safety rails: with thinking enabled, output ceilings are raised so reasoning never starves
  the visible answer — Anthropic `max_tokens ≥ budget + 4096`, Gemini `maxOutputTokens`
  raised to 65535 (gemini‑family models only; Gemma never receives `thinkingConfig`, which
  its API rejects).
- `include_reasoning_in_request` — echo reasoning back in assistant history (actual thinking
  only; nothing is fabricated). When unset it is enabled automatically for providers that
  require it (DeepSeek, Kimi/Moonshot, Xiaomi MiMo) and off everywhere else (Z.AI included).

**GLM / Z.AI quick reference** (OpenAI‑compatible `https://api.z.ai/api/paas/v4`, Coding
Plan `https://api.z.ai/api/coding/paas/v4`, China `https://open.bigmodel.cn/api/paas/v4`):

| Model | `thinking` | `reasoning_effort` |
|---|---|---|
| glm‑4.5 … glm‑5.1 | `enabled` / `disabled` (only when you set a preference) | not sent |
| glm‑5.2 | `enabled` / `disabled` | `high`, `max` (lower → `high`, `xhigh` → `max`) |
| glm‑5.3, glm‑5.3‑flash | always `enabled` ("off" → effort `low`) | `low`, `medium`, `high`, `max` |

Context windows for GLM models are filled in automatically (e.g. glm‑4.6 200K, glm‑5.2 1M,
glm‑5.3 1.28M) when the endpoint doesn't report them.
- Inline `<think>…</think>` blocks emitted by OpenAI‑compatible models are detected with a
  chunk‑boundary‑safe streaming parser and surfaced as native thinking parts.

## 🧩 Skills

The **Skills** screen in the sidebar manages Copilot Chat skills (folders with a `SKILL.md`)
in `~/.copilot/skills/`: search the catalogs and install, import from a URL or file, edit,
and delete. Copilot can also search/install skills itself through the extension's language
model tools (installs always ask for confirmation).

**Security scan.** Before anything is written, every file of the skill is scanned for data
exfiltration, prompt injection and destructive commands. The policy is set with the
🛡️ selector on the Skills screen or `customcopilot.skills.safetyScan`:

| Value | Behaviour |
|---|---|
| `block` *(default)* | Critical/high findings block the install or save; other findings ask for confirmation. |
| `warn` | Nothing is blocked; every finding asks for confirmation. |
| `off` | No scan at all (not recommended). |

Weakening the policy from the UI asks for confirmation. The setting is application‑scoped,
so a workspace's `.vscode/settings.json` cannot turn the scan off.

## 🧷 Custom Headers

`headers` adds custom HTTP headers to every request for a model. They are merged with the
default headers (`Authorization`, `Content-Type`, `User-Agent`) and take precedence on conflict.
Header values are masked in debug logs unless on a known‑safe list.

```jsonc
{
  "id": "custom-model",
  "owned_by": "provider",
  "baseUrl": "https://api.example.com/v1",
  "headers": {
    "X-API-Version": "2024-01",
    "X-Request-Source": "vscode-copilot"
  }
}
```

## 🧪 Custom Request Body (`extra`)

`extra` merges arbitrary parameters into the request body — useful for provider‑specific or
experimental features not covered by the dedicated fields. Works in all API modes.

```jsonc
{
  "id": "gpt-4o-mini",
  "owned_by": "openai",
  "baseUrl": "https://api.openai.com/v1",
  "apiMode": "openai-responses",
  "reasoning_effort": "high",
  "extra": { "reasoning": { "summary": "detailed" } }
}
```

`extra` values override standard parameters on conflict, so prefer the dedicated fields where
they exist.

## 🧰 Git Commit Messages

Mark a model with `"useForCommitGeneration": true`, then use the **Generate Commit Message**
button in the Source Control title bar (or the command of the same name). The output language is
controlled by `customcopilot.commitLanguage`, and you can override the prompt with
`customcopilot.commitMessagePrompt`. Works in **all** API modes, including `gemini` and `zai`.

## ⚡ Chat Generator

Open the **Chat Generator** entry in the configuration sidebar to fan a single prompt template
out into many Copilot chats at once — handy for running the same task across many files, items,
or variants.

1. **Prompt template** — write your prompt with a placeholder.
2. **Replacement source** — choose one of two modes:
   - **Simple** — replace a token (default `[REPLACE_THAT]`, configurable) with each non‑empty
     line of the values box. One line → one chat.
   - **Advanced (JSONL)** — paste one JSON object per line; each key `NAME` replaces the
     `[NAME]` token in the template (e.g. `{"FILE":"src/foo.ts","TASK":"add tests"}`), so you
     can substitute several placeholders per chat.
3. **Mode & model** — pick the Copilot mode (Agent / Ask / Edit) and one of your configured
   models (or the currently active model).
4. **Launch strategy**:
   - **Sequential** — runs each chat one after another, waiting for each response (reliable).
   - **Parallel** — fires the chats with a configurable delay so sessions run concurrently
     (best‑effort; VS Code exposes no API for guaranteed parallel auto‑submit).
5. **Preview** — *Generate Preview* lists every expanded prompt with **Copy** and **Open**
   (pre‑fills a chat without submitting) buttons; *Launch All* opens them with your chosen
   strategy.

## ⚙️ Settings Reference

Global settings (namespace `customcopilot.*`):

| Setting | Default | Description |
|---|---|---|
| `customcopilot.baseUrl` | `https://router.huggingface.co/v1` | Default base URL for OpenAI‑compatible requests. |
| `customcopilot.models` | `[]` | List of model configurations (see below). |
| `customcopilot.proxyUrl` | `""` | Global proxy (`socks5://`, `http://`, `https://`). |
| `customcopilot.userAgent` | Chrome UA string | Default User‑Agent for requests. |
| `customcopilot.delay` | `0` | Fixed delay (ms) between consecutive requests. |
| `customcopilot.retry` | enabled, 3 attempts | Retry policy for transient errors (429/5xx). |
| `customcopilot.chatRetries` | `0` | Automatic chat-level retries ("auto Try Again") when a request fails before any content streams. `0` off, `-1` infinite, `N` max attempts. |
| `customcopilot.chatRetryInterval` | `1000` | Delay (ms) between automatic chat-level retries. |
| `customcopilot.chatRetryJitter` | `0` | Optional random extra delay (0–N ms) added before each chat retry, spreading out batch retries. `0` disables. |
| `customcopilot.logLevel` | `off` | File log level → `~/.copilot/customcopilot/logs/`. |
| `customcopilot.logMessageContent` | `false` | Privacy opt‑in: when enabled AND `logLevel` is `debug`, full chat message content is written to the log file. Keep disabled unless you explicitly want conversation content persisted to disk. |
| `customcopilot.debugRequestLogging` | `false` | Detailed curl‑reproduction + response logging of failed requests (headers masked). |
| `customcopilot.commitLanguage` | `English` | Language for generated commit messages. |
| `customcopilot.commitMessagePrompt` | `""` | Custom system prompt for commit messages. |
| `customcopilot.readFileLines` | `0` | Lines to read for the `read_file` tool (0 = model decides). |
| `customcopilot.skills.safetyScan` | `block` | Skill security scan policy: `block`, `warn` or `off` (see **Skills**). |

Security‑sensitive settings (`models`, `proxyUrl`, `userAgent`, `promptOverride.*`, logging,
`skills.safetyScan`) are application‑scoped: they can only be set in user settings, never by a
workspace, so a cloned repository can't redirect your API keys to another server.

### Per‑model fields (`customcopilot.models[]`)

- `id` *(required)* — model identifier.
- `owned_by` / `provider` / `provide` *(required)* — provider id used for API‑key grouping.
- `displayName` — name shown in the Copilot model picker.
- `configId` — distinguishes multiple configs of the same `id` (`<id>::<configId>`).
- `family` — model family for behavior hints (default `oai-compatible`).
- `baseUrl`, `proxyUrl`, `userAgent` — per‑model overrides of the global values.
- `context_length` *(default 128000)*, `max_tokens` / `max_completion_tokens` *(default 4096)*.
- `vision` *(default false)* — image input support. `tool_calling` — tool/function calling support.
- `temperature` *(0–2, default 0)*, `top_p`, `top_k`, `min_p`.
- `frequency_penalty`, `presence_penalty`, `repetition_penalty`.
- `reasoning_effort` — `none` | `minimal` | `low` | `medium` | `high` | `xhigh` | `max` | `ultra` (auto‑clamped per provider; `none` disables thinking).
- `reasoning` — OpenRouter‑style object (`enabled`, `effort`, `exclude`, `max_tokens`).
- `thinking` — `{ "type": "enabled" | "disabled" | "adaptive" }` (Z.AI / ARK style).
- `enable_thinking`, `thinking_budget` — toggle/limit chain‑of‑thought output.
- `include_reasoning_in_request` — echo `reasoning_content` back in assistant messages.
- `headers` — custom HTTP headers. `extra` — extra request‑body params.
- `apiMode` — `openai` | `openai-responses` | `ollama` | `anthropic` | `gemini` | `zai`.
- `delay` — per‑model request delay (ms). `useForCommitGeneration` — use for commit messages.
- Auto‑generated: `configId` is auto‑assigned (`1`, `2`, …) when a model with the same `id`
  already exists and no explicit `configId` is set. Existing duplicates are migrated on first
  launch.

## 🧑‍💻 Commands

| Command | ID |
|---|---|
| Set API Key For Source | `customcopilot.setProviderApikey` |
| Open Configuration UI | `customcopilot.openConfig` |
| Generate Commit Message | `customcopilot.generateGitCommitMessage` |
| Stop Commit Message Generation | `customcopilot.abortGitCommitMessage` |
| Toggle Model Capability (tools / vision / thinking) | `customcopilot.toggleModelCapability` |
| Select Commit Message Model | `customcopilot.setDefaultModel` |
| Show Background Agents | `customcopilot.showAgents` |
| Stop All Background Agents | `customcopilot.stopAllAgents` |
| Resume Background Agent (view / popup) | `customcopilot.resumeAgentById` |
| Show Agent Map | `customcopilot.showAgentMap` |

## 🏗 Development

```bash
npm install          # install dependencies
npm run watch        # tsc --watch (used by the F5 dev host)
npm run compile      # one‑off build → out/
npm run lint         # eslint src
npm run format       # prettier --write .
npm run test         # compile + @vscode/test-electron
npm run build        # package → extension.vsix
```

Press `F5` to launch the Extension Development Host. See [AGENTS.md](AGENTS.md) for architecture
and contribution conventions.

## 🙏 Credits

- [Hugging Face VS Code Chat Extension](https://github.com/huggingface/huggingface-vscode-chat)
- [oai-compatible-copilot by JohnnyZ93](https://github.com/JohnnyZ93/oai-compatible-copilot)
- [microsoft/vscode](https://github.com/microsoft/vscode)
- [Hermes Agent](https://github.com/NousResearch/hermes-agent) — provider reasoning‑effort
  vocabularies and thinking‑budget safety patterns were ported from its provider registry.
- [VS Code Language Model Chat Provider API](https://code.visualstudio.com/api/extension-guides/ai/language-model-chat-provider)
- [Contributors](https://github.com/keklick1337/custom-copilot/graphs/contributors)

## 📄 License

[MIT](LICENSE) © keklick1337
