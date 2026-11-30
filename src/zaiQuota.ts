import * as vscode from "vscode";
import { createHash } from "crypto";
import { normalizeUserModels, isZaiHost, safeUrlHost, resolveProxyUrl } from "./utils";
import type { CustomModelItem } from "./types";
import { parseApiKeys } from "./keyBalancer";
import { buildFetchNetworkInit, proxyFetch } from "./network";
import { logger } from "./logger";

/**
 * Z.AI / BigModel Coding Plan quota (ZCode `bigmodelUsageQuotaProvider`):
 * GET {host}/api/monitor/usage/quota/limit with the RAW key in `authorization`
 * (a "Bearer " prefix fails auth). Limits are identified by type+unit+number.
 */

interface QuotaLimit {
	type?: string;
	unit?: number;
	number?: number;
	percentage?: number;
	usage?: number;
	remaining?: number;
	nextResetTime?: number;
}

interface QuotaResponse {
	code?: number;
	success?: boolean;
	msg?: string;
	data?: { level?: string; limits?: QuotaLimit[] };
}

function quotaHost(baseUrl: string): string {
	const host = safeUrlHost(baseUrl);
	return host.endsWith("bigmodel.cn") ? "https://open.bigmodel.cn" : "https://api.z.ai";
}

/** Known limit kinds: label for the dialog/tooltip, short tag for the status bar. */
function limitKind(limit: QuotaLimit): { label: string; short: string } | undefined {
	if (limit.type === "TOKENS_LIMIT" && limit.unit === 3 && limit.number === 5) {
		return { label: "5-hour prompts", short: "5h" };
	}
	if (limit.type === "TOKENS_LIMIT" && limit.unit === 6 && limit.number === 1) {
		return { label: "Weekly prompts", short: "wk" };
	}
	if (limit.type === "TIME_LIMIT" && limit.unit === 5 && limit.number === 1) {
		return { label: "Monthly MCP / tools", short: "mcp" };
	}
	return undefined;
}

function describe(limit: QuotaLimit): string | undefined {
	const pct = typeof limit.percentage === "number" ? `${Math.round(limit.percentage)}% used` : undefined;
	const reset =
		typeof limit.nextResetTime === "number" && limit.nextResetTime > 0
			? `resets ${new Date(limit.nextResetTime).toLocaleString()}`
			: undefined;
	const label = limitKind(limit)?.label;
	if (!label) {
		return undefined;
	}
	const counts =
		typeof limit.usage === "number" && typeof limit.remaining === "number"
			? `${limit.usage} used / ${limit.remaining} left`
			: undefined;
	return [label, pct, counts, reset].filter(Boolean).join(" · ");
}

/** Command: pick a Z.AI provider and show its Coding Plan usage. */
export async function showZaiQuota(secrets: vscode.SecretStorage): Promise<void> {
	const config = vscode.workspace.getConfiguration();
	const models = normalizeUserModels(config.get<unknown>("customcopilot.models", []));
	const providers = new Map<string, string>();
	for (const m of models) {
		if (m.baseUrl && isZaiHost(m.baseUrl) && m.owned_by) {
			providers.set(m.owned_by.toLowerCase(), m.baseUrl);
		}
	}
	if (providers.size === 0) {
		vscode.window.showInformationMessage("No Z.AI / BigModel provider is configured.");
		return;
	}
	const names = [...providers.keys()];
	const provider = names.length === 1 ? names[0] : await vscode.window.showQuickPick(names, { title: "Z.AI provider" });
	if (!provider) {
		return;
	}
	const keys = parseApiKeys((await secrets.get(`customcopilot.apiKey.${provider}`)) ?? "");
	if (keys.length === 0) {
		vscode.window.showWarningMessage(`No API key stored for "${provider}".`);
		return;
	}
	const url = `${quotaHost(providers.get(provider)!)}/api/monitor/usage/quota/limit`;
	const proxy = config.get<string>("customcopilot.proxyUrl", "").trim() || undefined;
	const lines: string[] = [];
	for (const [i, key] of keys.entries()) {
		const tag = keys.length > 1 ? `Key #${i + 1}: ` : "";
		try {
			const res = await proxyFetch(url, {
				...buildFetchNetworkInit(proxy),
				method: "GET",
				headers: { authorization: key, accept: "application/json" },
			});
			const body = (await res.json().catch(() => ({}))) as QuotaResponse;
			if (!res.ok || body.success === false) {
				lines.push(`${tag}unavailable (${res.status}${body.msg ? `: ${body.msg}` : ""}) — not a Coding Plan key?`);
				continue;
			}
			const level = body.data?.level ? `${body.data.level.toUpperCase()} plan` : "plan";
			const parts = (body.data?.limits ?? []).map(describe).filter((s): s is string => !!s);
			lines.push(`${tag}${level}${parts.length ? `\n  ${parts.join("\n  ")}` : ""}`);
		} catch (err) {
			logger.warn("zai.quota.error", { error: err instanceof Error ? err.message : String(err) });
			lines.push(`${tag}request failed: ${err instanceof Error ? err.message : String(err)}`);
		}
	}
	vscode.window.showInformationMessage(`Z.AI quota (${provider})`, { modal: true, detail: lines.join("\n\n") });
}

// ── Status-bar quota ─────────────────────────────────────────────────────────

export interface ZaiQuotaLimit {
	label: string;
	/** Short tag for the status-bar text: "5h", "wk", "mcp". */
	short: string;
	percentage?: number;
	usage?: number;
	remaining?: number;
	/** Epoch ms of the next reset. */
	resetAt?: number;
}

export interface ZaiQuotaSnapshot {
	provider: string;
	level?: string;
	limits: ZaiQuotaLimit[];
	/** Set when the quota could not be read (not a Coding Plan key, network…). */
	error?: string;
	fetchedAt: number;
}

/** Fresh quota is reused for a minute; a failure is not retried for 5 minutes. */
const QUOTA_TTL_MS = 60_000;
const QUOTA_ERROR_TTL_MS = 5 * 60_000;

const quotaCache = new Map<string, { fingerprint: string; snapshot?: ZaiQuotaSnapshot; pending?: Promise<ZaiQuotaSnapshot> }>();

/** Forget cached quota (keys changed / manual refresh). */
export function clearZaiQuotaCache(): void {
	quotaCache.clear();
}

/** Z.AI provider name of a model config, or undefined when it is not on a Z.AI / BigModel host. */
export function zaiQuotaProvider(um: CustomModelItem | undefined): string | undefined {
	if (!um?.baseUrl || !um.owned_by || !isZaiHost(um.baseUrl)) {
		return undefined;
	}
	return um.owned_by.toLowerCase();
}

/**
 * Quota for the status bar: only for a Z.AI / BigModel model whose provider
 * has exactly ONE stored key (with several keys there is no single quota to
 * show — use the "Show Z.AI Coding Plan Quota" command) and no remote key
 * source. Returns undefined when not applicable.
 */
export async function statusBarZaiQuota(
	secrets: vscode.SecretStorage,
	um: CustomModelItem | undefined,
	force = false
): Promise<ZaiQuotaSnapshot | undefined> {
	const provider = zaiQuotaProvider(um);
	if (!provider || !um?.baseUrl) {
		return undefined;
	}
	if (await secrets.get(`customcopilot.apiKeySource.${provider}`)) {
		return undefined;
	}
	const keys = parseApiKeys((await secrets.get(`customcopilot.apiKey.${provider}`)) ?? "");
	if (keys.length !== 1) {
		return undefined;
	}
	const key = keys[0];
	const fingerprint = createHash("sha256").update(`${um.baseUrl}\n${key}`).digest("hex").slice(0, 16);
	const entry = quotaCache.get(provider);
	if (entry && entry.fingerprint === fingerprint) {
		if (entry.pending) {
			return entry.pending;
		}
		const snap = entry.snapshot;
		if (snap && !force && Date.now() - snap.fetchedAt < (snap.error ? QUOTA_ERROR_TTL_MS : QUOTA_TTL_MS)) {
			return snap;
		}
	}
	const config = vscode.workspace.getConfiguration();
	const proxy = resolveProxyUrl(um.proxyUrl, config.get<string>("customcopilot.proxyUrl", "").trim());
	const pending = fetchSnapshot(provider, um.baseUrl, key, proxy);
	quotaCache.set(provider, { fingerprint, snapshot: entry?.fingerprint === fingerprint ? entry.snapshot : undefined, pending });
	const snapshot = await pending;
	const current = quotaCache.get(provider);
	if (current?.pending === pending) {
		quotaCache.set(provider, { fingerprint, snapshot });
	}
	return snapshot;
}

async function fetchSnapshot(provider: string, baseUrl: string, key: string, proxy: string | undefined): Promise<ZaiQuotaSnapshot> {
	const url = `${quotaHost(baseUrl)}/api/monitor/usage/quota/limit`;
	try {
		const res = await proxyFetch(url, {
			...buildFetchNetworkInit(proxy),
			method: "GET",
			headers: { authorization: key, accept: "application/json" },
			signal: AbortSignal.timeout(15_000),
		});
		const body = (await res.json().catch(() => ({}))) as QuotaResponse;
		if (!res.ok || body.success === false) {
			return { provider, limits: [], error: `${res.status}${body.msg ? `: ${body.msg}` : ""} — not a Coding Plan key?`, fetchedAt: Date.now() };
		}
		const limits: ZaiQuotaLimit[] = [];
		for (const l of body.data?.limits ?? []) {
			const kind = limitKind(l);
			if (!kind) {
				continue;
			}
			limits.push({
				...kind,
				percentage: typeof l.percentage === "number" ? l.percentage : undefined,
				usage: typeof l.usage === "number" ? l.usage : undefined,
				remaining: typeof l.remaining === "number" ? l.remaining : undefined,
				resetAt: typeof l.nextResetTime === "number" && l.nextResetTime > 0 ? l.nextResetTime : undefined,
			});
		}
		return { provider, level: body.data?.level, limits, fetchedAt: Date.now() };
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		logger.warn("zai.quota.statusBar.error", { provider, error: message });
		return { provider, limits: [], error: message, fetchedAt: Date.now() };
	}
}
