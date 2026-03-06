const SEED = "mvhx-97";

function safeBtoa(input: string) {
	if (!import.meta.client) return input;
	return window.btoa(input);
}

function safeAtob(input: string) {
	if (!import.meta.client) return input;
	return window.atob(input);
}

export function obfuscateId(value: string): string {
	const raw = `${SEED}:${value}`;
	const encoded = safeBtoa(raw).replace(/=+$/g, "");
	return encoded.split("").reverse().join("");
}

export function revealId(value: string): string {
	try {
		const reversed = value.split("").reverse().join("");
		const decoded = safeAtob(reversed);
		if (!decoded.startsWith(`${SEED}:`)) return "";
		return decoded.slice(SEED.length + 1);
	} catch {
		return "";
	}
}

export const STORE_KEYS = {
	history: "__mxh.v3",
	homeCache: (lang: string) => `__mxc.${lang}.v2`,
	progress: (movieRef: string, episodeRef: string) =>
		`__mxp.${movieRef}.${episodeRef}`,
};
