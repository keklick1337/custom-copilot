import type { MessageConversionConfig } from "./commonApi";
import * as vscode from "vscode";
import { LanguageModelChatInformation, LanguageModelChatRequestMessage, LanguageModelChatTool } from "vscode";
import { countMessageTokens, countToolTokens } from "./provideToken";
import { getUserModels, resolveUserModelById, resolveProxyUrl } from "./utils";
import { clearZaiQuotaCache, statusBarZaiQuota, zaiQuotaProvider, type ZaiQuotaSnapshot } from "./zaiQuota";
import { maskProxyCredentials } from "./network";
import type { CustomApiMode, CustomModelItem } from "./types";

// Persistent state for diagnostics
interface DiagnosticsState {
	modelId: string;
	modelName: string;
	provider: string;
	messagesTokens: number;
	toolTokens: number;
	totalTokenCount: number;
	maxTokens: number;
	proxyUrl: string;
	isProxyUsed: boolean;
}

const lastStats: DiagnosticsState = {
	modelId: "N/A",
	modelName: "N/A",
	provider: "N/A",
	messagesTokens: 0,
	toolTokens: 0,
	totalTokenCount: 0,
	maxTokens: 0,
	proxyUrl: "none",
	isProxyUsed: false,
};

/**
 * Monotonic counter incremented at the start of every status-bar update.
 * After the (async) token counting finishes, we compare the saved snapshot
 * against the current value to decide whether this update is still the
 * latest — if a newer request has already started, we discard the stale
 * results so they don't overwrite newer data.
 */
let statusUpdateSeq = 0;

// ── Rendering state ──────────────────────────────────────────────────────────
// The item is rendered from a base part (model / context meter, owned by
// updateContextStatusBar) plus an optional Z.AI Coding Plan quota part that
// arrives asynchronously.

const SETTINGS_LINK = "[⚙️ Open Settings](command:customcopilot.openConfig)";
let statusItem: vscode.StatusBarItem | undefined;
let secretsRef: vscode.SecretStorage | undefined;
let baseText = "$(sparkle) Copilot: Ready";
let baseTooltip = "### 💫 **Custom Copilot Connection Diagnostics**\n\nStatus: **Ready**\n\nClick to check token usage, proxy settings, or configure the extension.\n\n";
let baseBackground: vscode.ThemeColor | undefined;
/** Model whose provider quota is shown (the active model, or the only Z.AI provider at startup). */
let quotaModel: CustomModelItem | undefined;
let quota: ZaiQuotaSnapshot | undefined;
let quotaSeq = 0;
const QUOTA_POLL_MS = 5 * 60_000;

function quotaEnabled(): boolean {
	return vscode.workspace.getConfiguration().get<boolean>("customcopilot.zaiQuotaStatusBar", true);
}

function relativeTime(ts: number): string {
	const ms = ts - Date.now();
	if (ms <= 0) {
		return "now";
	}
	const min = Math.round(ms / 60_000);
	if (min < 60) {
		return `in ${min}m`;
	}
	const h = Math.floor(min / 60);
	if (h < 48) {
		return `in ${h}h ${min % 60}m`;
	}
	return `in ${Math.round(h / 24)}d`;
}

/** Status-bar suffix: "5h 12% · wk 40%" (prompt limits only). */
function quotaShortText(q: ZaiQuotaSnapshot): string {
	return q.limits
		.filter((l) => l.short !== "mcp" && typeof l.percentage === "number")
		.map((l) => `${l.short} ${Math.round(l.percentage!)}%`)
		.join(" · ");
}

function quotaMaxPercent(q: ZaiQuotaSnapshot | undefined): number {
	return Math.max(0, ...(q?.limits ?? []).map((l) => l.percentage ?? 0));
}

function quotaTooltip(q: ZaiQuotaSnapshot): string {
	const plan = q.level ? ` · ${q.level.toUpperCase()}` : "";
	let md = `---\n\n#### 🟦 Z.AI Coding Plan${plan} (\`${q.provider}\`)\n\n`;
	if (q.error) {
		md += `Quota unavailable: ${q.error.replace(/[|`*_[\]]/g, " ")}\n\n`;
	} else if (q.limits.length === 0) {
		md += "No limits reported.\n\n";
	} else {
		md += "| Limit | Used | Left | Resets |\n|---|---|---|---|\n";
		for (const l of q.limits) {
			const pct = typeof l.percentage === "number" ? `${createProgressBar(l.percentage, 100)}` : "—";
			const used = typeof l.usage === "number" ? ` (${l.usage})` : "";
			const left = typeof l.remaining === "number" ? String(l.remaining) : "—";
			const reset = l.resetAt ? `${relativeTime(l.resetAt)} (${new Date(l.resetAt).toLocaleString()})` : "—";
			md += `| ${l.label} | ${pct}${used} | ${left} | ${reset} |\n`;
		}
		md += "\n";
	}
	const age = Math.max(0, Math.round((Date.now() - q.fetchedAt) / 1000));
	md += `_Updated ${age < 60 ? `${age}s` : `${Math.round(age / 60)}m`} ago_ · [↻ Refresh](command:customcopilot.refreshZaiQuota) · [Details](command:customcopilot.showZaiQuota)\n\n`;
	return md;
}

/** Re-render the item from the base part + quota part. */
function render(): void {
	if (!statusItem) {
		return;
	}
	const q = quotaEnabled() ? quota : undefined;
	const short = q && !q.error ? quotaShortText(q) : "";
	statusItem.text = short ? `${baseText} · $(dashboard) ${short}` : baseText;
	const md = new vscode.MarkdownString(`${baseTooltip}${q ? quotaTooltip(q) : ""}---\n\n${SETTINGS_LINK}`);
	md.isTrusted = true;
	statusItem.tooltip = md;
	const qMax = q && !q.error ? quotaMaxPercent(q) : 0;
	statusItem.backgroundColor =
		qMax >= 95 ? new vscode.ThemeColor("statusBarItem.errorBackground") : baseBackground ?? (qMax >= 80 ? new vscode.ThemeColor("statusBarItem.warningBackground") : undefined);
	statusItem.show();
}

/** Point the quota part at a model (undefined / non-Z.AI hides it) and refresh it. */
async function refreshQuota(um: CustomModelItem | undefined, force = false): Promise<void> {
	const seq = ++quotaSeq;
	if (!secretsRef || !quotaEnabled() || !zaiQuotaProvider(um)) {
		quotaModel = undefined;
		quota = undefined;
		render();
		return;
	}
	if (zaiQuotaProvider(quotaModel) !== zaiQuotaProvider(um)) {
		quota = undefined;
	}
	quotaModel = um;
	const snap = await statusBarZaiQuota(secretsRef, um, force);
	if (seq !== quotaSeq) {
		return;
	}
	quota = snap;
	render();
}

/** Startup: show the quota when exactly one Z.AI / BigModel provider is configured. */
function defaultQuotaModel(): CustomModelItem | undefined {
	const zai = getUserModels().filter((m) => !!zaiQuotaProvider(m));
	const providers = new Set(zai.map((m) => zaiQuotaProvider(m)));
	return providers.size === 1 ? zai[0] : undefined;
}

export function initStatusBar(context: vscode.ExtensionContext): vscode.StatusBarItem {
	// Create status bar item for token count display
	const tokenCountStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
	tokenCountStatusBarItem.name = "Custom Copilot Status";
	tokenCountStatusBarItem.command = "customcopilot.showStatusBarMenu";
	context.subscriptions.push(tokenCountStatusBarItem);
	statusItem = tokenCountStatusBarItem;
	secretsRef = context.secrets;
	render();

	// Z.AI Coding Plan quota: startup, manual refresh, key/setting changes,
	// and a slow poll while the window is focused.
	void refreshQuota(defaultQuotaModel());
	const poll = setInterval(() => {
		if (quotaModel && vscode.window.state.focused) {
			void refreshQuota(quotaModel);
		}
	}, QUOTA_POLL_MS);
	context.subscriptions.push(
		{ dispose: () => clearInterval(poll) },
		vscode.commands.registerCommand("customcopilot.refreshZaiQuota", async () => {
			clearZaiQuotaCache();
			await refreshQuota(quotaModel ?? defaultQuotaModel(), true);
		}),
		context.secrets.onDidChange((e) => {
			if (e.key.startsWith("customcopilot.apiKey")) {
				clearZaiQuotaCache();
				void refreshQuota(quotaModel ?? defaultQuotaModel(), true);
			}
		}),
		vscode.workspace.onDidChangeConfiguration((e) => {
			if (e.affectsConfiguration("customcopilot.zaiQuotaStatusBar") || e.affectsConfiguration("customcopilot.models")) {
				void refreshQuota(quotaModel ?? defaultQuotaModel());
			}
		})
	);

	// Register command to show detailed diagnostic popup
	context.subscriptions.push(
		vscode.commands.registerCommand("customcopilot.showStatusBarMenu", async () => {
			const items: vscode.QuickPickItem[] = [
				{
					label: `$(hubot) Active Model: ${lastStats.modelName}`,
					description: `Family: ${lastStats.provider}`,
					detail: `Identifier: ${lastStats.modelId}`,
				},
				{
					label: `$(symbol-parameter) Usage: ${formatTokenCount(lastStats.totalTokenCount)} / ${formatTokenCount(lastStats.maxTokens)}`,
					description:
						lastStats.maxTokens > 0 ? `${((lastStats.totalTokenCount / lastStats.maxTokens) * 100).toFixed(1)}%` : "0%",
					detail: `Prompt-to-Response Window: Messages (${formatTokenCount(lastStats.messagesTokens)}) • Tools (${formatTokenCount(lastStats.toolTokens)})`,
				},
				{
					label: `$(globe) Network Proxy: ${lastStats.isProxyUsed ? "Configured" : "Direct Connection"}`,
					description: lastStats.isProxyUsed ? `${lastStats.proxyUrl}` : "Bypass (No Proxy)",
					detail: lastStats.isProxyUsed
						? "Sourced proxy is active for all outgoing target endpoints."
						: "Direct standard NAT routing bypasses active proxies.",
				},
				...(quota && quotaEnabled()
					? [
						{
							label: `$(dashboard) Z.AI quota${quota.level ? ` (${quota.level.toUpperCase()})` : ""}: ${quota.error ? "unavailable" : quotaShortText(quota) || "—"}`,
							description: quota.provider,
							detail: quota.error
								? quota.error
								: quota.limits
									.map((l) => `${l.label} ${typeof l.percentage === "number" ? `${Math.round(l.percentage)}%` : "—"}${l.resetAt ? ` (resets ${relativeTime(l.resetAt)})` : ""}`)
									.join(" • "),
						},
					]
					: []),
				{
					label: "",
					kind: vscode.QuickPickItemKind.Separator,
				},
				{
					label: "$(gear) Configure Custom Copilot",
					description: "Launch sidebar settings panel",
				},
			];

			const selected = await vscode.window.showQuickPick(items, {
				title: "Custom Copilot - Connection & Token Diagnostics",
				placeHolder: "Select a configuration item or execute adjustments",
			});

			if (selected?.label === "$(gear) Configure Custom Copilot") {
				await vscode.commands.executeCommand("customcopilot.openConfig");
			} else if (selected?.label.startsWith("$(dashboard) Z.AI quota")) {
				await vscode.commands.executeCommand("customcopilot.refreshZaiQuota");
				await vscode.commands.executeCommand("customcopilot.showZaiQuota");
			}
		})
	);

	return tokenCountStatusBarItem;
}

/**
 * Format number to thousands (K, M, B) format
 * @param value The number to format
 * @returns Formatted string (e.g., "2.3K", "168.0K")
 */
export function formatTokenCount(value: number): string {
	if (value >= 1_000_000_000) {
		return (value / 1_000_000_000).toFixed(1) + "B";
	} else if (value >= 1_000_000) {
		return (value / 1_000_000).toFixed(1) + "M";
	} else if (value >= 1_000) {
		return (value / 1_000).toFixed(1) + "K";
	}
	return value.toLocaleString();
}

/**
 * Create a visual progress bar showing token usage
 * @param usedTokens Tokens used
 * @param maxTokens Maximum tokens available
 * @returns Progress bar string (e.g., "▆ 75.2%")
 */
export function createProgressBar(usedTokens: number, maxTokens: number): string {
	const blocks = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
	const usagePercentage = Math.min((usedTokens / maxTokens) * 100, 100);
	const blockIndex = Math.min(Math.floor((usagePercentage / 100) * blocks.length), blocks.length - 1);

	return `${blocks[blockIndex]} ${usagePercentage.toFixed(1)}%`;
}

/**
 * Update the status bar with token usage information
 * @param messages The chat messages to count tokens for
 * @param tools Optional tool definitions to count tokens for
 * @param model The language model information
 * @param statusBarItem The status bar item to update
 * @param modelConfig Configuration including reasoning settings
 */
export async function updateContextStatusBar(
	messages: readonly LanguageModelChatRequestMessage[],
	tools: readonly LanguageModelChatTool[] | undefined,
	model: LanguageModelChatInformation,
	statusBarItem: vscode.StatusBarItem,
	modelConfig: MessageConversionConfig,
	vendorApiMode?: CustomApiMode
): Promise<void> {
	// ── Phase 1: immediate (synchronous) update ───────────────────────────
	// Update the model name and a "calculating…" indicator right away so the
	// status bar never shows stale data while the (CPU-bound) tokenizer runs.
	// Token counting can take hundreds of milliseconds for long conversations;
	// without this, the bar freezes on the previous request's numbers until
	// the new count finishes.

	const mySeq = ++statusUpdateSeq;
	const maxTokens = model.maxInputTokens + model.maxOutputTokens;

	// Resolve proxy synchronously so it's available immediately too.
	const config = vscode.workspace.getConfiguration();
	const globalProxyUrl = config.get<string>("customcopilot.proxyUrl", "").trim();
	const userModels = getUserModels();
	// Resolve the exact config entry behind this (possibly prefixed) id via
	// the shared resolver (single source of truth with provider.ts).
	const um: CustomModelItem | undefined = resolveUserModelById(model.id, userModels, vendorApiMode);

	const activeProxy = resolveProxyUrl(um?.proxyUrl, globalProxyUrl);

	// Show model + "calculating" indicator immediately
	lastStats.modelId = model.id;
	lastStats.modelName = model.name;
	lastStats.provider = model.family ?? "customcopilot";
	lastStats.maxTokens = maxTokens;
	if (activeProxy) {
		// Never surface proxy credentials (user:pass@) in tooltips / QuickPick.
		lastStats.proxyUrl = maskProxyCredentials(activeProxy);
		lastStats.isProxyUsed = true;
	} else {
		lastStats.proxyUrl = "Direct";
		lastStats.isProxyUsed = false;
	}

	statusItem = statusBarItem;
	baseText = `$(sparkle) ${model.name} · …`;
	baseBackground = undefined;
	baseTooltip =
		`### 💫 **Custom Copilot Diagnostics**\n\n` +
		`- **Active Model**: \`${model.name}\`\n` +
		`- **Context Limit**: ${formatTokenCount(maxTokens)} tokens\n` +
		`- **Usage**: _calculating…_\n\n`;
	render();
	// Quota of the active model's provider (cached; hidden for non-Z.AI).
	void refreshQuota(um);

	// ── Phase 2: deferred token counting ───────────────────────────────────
	// Count tokens in the background, then update the progress bar / tooltip /
	// background color. A staleness guard prevents out-of-order updates when
	// multiple requests arrive in quick succession (the fire-and-forget caller
	// in provider.ts means several `updateContextStatusBar` calls can overlap).

	const tokenCountPromises = messages.map((message) => countMessageTokens(message, modelConfig));
	const tokenCounts = await Promise.all(tokenCountPromises);
	const messagesTokens = tokenCounts.reduce((sum, count) => sum + count, 0);

	let toolTokens = 0;
	if (tools && tools.length > 0) {
		toolTokens = await countToolTokens(tools);
	}

	// Stale guard: a newer request has already started — discard these results.
	if (mySeq !== statusUpdateSeq) {
		return;
	}

	const totalTokenCount = messagesTokens + toolTokens;

	// Populate persistent stats for QuickPick diagnosis
	lastStats.messagesTokens = messagesTokens;
	lastStats.toolTokens = toolTokens;
	lastStats.totalTokenCount = totalTokenCount;

	// Create visual progress bar with single progressive block
	const progressBar = createProgressBar(totalTokenCount, maxTokens);
	// Keep the model name visible alongside the context meter — "which model
	// am I on" is the most common question the bar answers.
	baseText = `$(sparkle) ${model.name} · ${progressBar}`;

	// Markdown tooltip (the Z.AI quota part and the settings link are added by render())
	let tip = "";
	tip += `### 💫 **Custom Copilot Diagnostics**\n\n`;
	tip += `- **Active Model**: \`${model.name}\`\n`;
	tip += `- **Context Limit**: ${formatTokenCount(maxTokens)} tokens\n`;
	tip += `- **Usage Intensity**: ${progressBar} (${formatTokenCount(totalTokenCount)} / ${formatTokenCount(maxTokens)} used)\n`;
	tip += `- **Messages Contribution**: ${formatTokenCount(messagesTokens)} (${Math.min((messagesTokens / maxTokens) * 100, 100).toFixed(1)}%)\n`;
	tip += `- **Tool Definitions**: ${formatTokenCount(toolTokens)} (${Math.min((toolTokens / maxTokens) * 100, 100).toFixed(1)}%)\n`;
	const headroom = Math.max(0, maxTokens - totalTokenCount);
	tip += `- **Headroom Left**: ${formatTokenCount(headroom)} tokens (${Math.min((headroom / maxTokens) * 100, 100).toFixed(1)}%)\n`;
	tip += `- **Output Reserve**: ${formatTokenCount(model.maxOutputTokens)} tokens (${((model.maxOutputTokens / maxTokens) * 100).toFixed(1)}% of window)\n`;
	tip += `- **Input Window**: ${formatTokenCount(model.maxInputTokens)} tokens\n`;
	tip += `- **Network Routing**: ${lastStats.isProxyUsed ? `🌐 Proxy (\`${lastStats.proxyUrl}\`)` : "🔌 Direct Connection"}\n\n`;
	baseTooltip = tip;

	// Add color coding based on token usage
	const usagePercentage = (totalTokenCount / maxTokens) * 100;
	if (usagePercentage >= 90) {
		baseBackground = new vscode.ThemeColor("statusBarItem.errorBackground");
	} else if (usagePercentage >= 70) {
		baseBackground = new vscode.ThemeColor("statusBarItem.warningBackground");
	} else {
		baseBackground = undefined;
	}

	render();
}
