import { spawnSync as e } from "node:child_process";
import { existsSync as t, readFileSync as n, statSync as r, unlinkSync as i } from "node:fs";
import { Box as a, Container as o, Image as s, Spacer as c, Text as l, getCellDimensions as u, getImageDimensions as d, truncateToWidth as f, visibleWidth as p } from "@earendil-works/pi-tui";
import { homedir as m, tmpdir as h } from "node:os";
import { isAbsolute as g, join as ee, resolve as _ } from "node:path";
import { platform as v } from "node:process";
import { randomUUID as te } from "node:crypto";
import { CustomEditor as ne } from "@earendil-works/pi-coding-agent";
//#region src/store/types.ts
var y = 64 * 1024 * 1024, re = "image-paste";
//#endregion
//#region src/mime.ts
function b(e) {
	if (e.length >= 8 && e[0] === 137 && e[1] === 80 && e[2] === 78 && e[3] === 71 && e[4] === 13 && e[5] === 10 && e[6] === 26 && e[7] === 10) return "image/png";
	if (e.length >= 3 && e[0] === 255 && e[1] === 216 && e[2] === 255) return "image/jpeg";
	if (e.length >= 6 && e[0] === 71 && e[1] === 73 && e[2] === 70 && e[3] === 56 && (e[4] === 55 || e[4] === 57) && e[5] === 97) return "image/gif";
	if (e.length >= 12 && e[0] === 82 && e[1] === 73 && e[2] === 70 && e[3] === 70 && e[8] === 87 && e[9] === 69 && e[10] === 66 && e[11] === 80) return "image/webp";
}
//#endregion
//#region src/ingest/path-parser.ts
var x = /^([a-zA-Z]):[\\/](.*)$/;
function ie(e) {
	return x.test(e);
}
function S(e) {
	return e.startsWith("\\\\") && e.length > 2;
}
function C(e) {
	return ie(e) || S(e);
}
function w(e) {
	return e.startsWith("/") || e.startsWith("~/") || e === "~" || e.startsWith("./") || e.startsWith("../") || C(e);
}
function T(e, t) {
	return !!(t + 2 < e.length && /[a-zA-Z]/.test(e[t]) && e[t + 1] === ":" && (e[t + 2] === "\\" || e[t + 2] === "/") || t + 1 < e.length && e[t] === "\\" && e[t + 1] === "\\");
}
var E;
function ae() {
	if (E !== void 0) return E;
	if (v !== "linux") return E = !1, E;
	if (process.env.WSL_DISTRO_NAME || process.env.WSL_INTEROP) return E = !0, E;
	try {
		let e = n("/proc/version", "utf8");
		E = /microsoft|wsl/i.test(e);
	} catch {
		E = !1;
	}
	return E;
}
function oe(e) {
	let t = x.exec(e);
	if (t) {
		let e = t[1].toLowerCase(), n = t[2].replace(/\\/g, "/");
		return n.length > 0 ? `/mnt/${e}/${n}` : `/mnt/${e}`;
	}
	return S(e) ? e.replace(/\\/g, "/") : e;
}
function se(e, t) {
	return e === "~" ? m() : e.startsWith("~/") ? _(m(), e.slice(2)) : C(e) ? v === "win32" ? e : ae() ? oe(e) : e : g(e) ? e : _(t, e);
}
function D(e) {
	let t = "";
	for (let n = 0; n < e.length; n++) {
		let r = e[n];
		r === "\\" && n + 1 < e.length ? t += e[++n] : t += r;
	}
	return t;
}
function ce(e) {
	let t = [], n = 0;
	for (; n < e.length;) {
		let r = e[n];
		if (/\s/.test(r)) {
			n++;
			continue;
		}
		let i = n;
		if (r === "'" || r === "\"") {
			let a = r;
			n++;
			let o = T(e, n), s = "", c = !1;
			for (; n < e.length;) {
				let t = e[n];
				if (!o && t === "\\" && a === "\"" && n + 1 < e.length) {
					s += e[n + 1], n += 2;
					continue;
				}
				if (t === a) {
					n++, c = !0;
					break;
				}
				s += t, n++;
			}
			c && w(s) && t.push({
				raw: e.slice(i, n),
				value: s,
				start: i,
				end: n,
				bare: !1
			});
			continue;
		}
		let a = T(e, n), o = "";
		for (; n < e.length;) {
			let t = e[n];
			if (/\s/.test(t)) break;
			if (!a && t === "\\" && n + 1 < e.length) {
				o += t + e[n + 1], n += 2;
				continue;
			}
			o += t, n++;
		}
		let s = a ? o : D(o);
		w(s) && t.push({
			raw: o,
			value: s,
			start: i,
			end: n,
			bare: !0
		});
	}
	return t;
}
//#endregion
//#region src/ingest/loader.ts
function O(e, t) {
	return d(e, t) ?? void 0;
}
function le(e, i, a = y) {
	let o = se(e, i);
	try {
		if (!t(o)) return {
			ok: !1,
			reason: "missing",
			path: o
		};
		let e = r(o);
		if (!e.isFile()) return {
			ok: !1,
			reason: "not-file",
			path: o
		};
		if (e.size > a) return {
			ok: !1,
			reason: "too-large",
			path: o
		};
		let i = n(o), s = b(i);
		if (!s) return {
			ok: !1,
			reason: "unsupported",
			path: o
		};
		let c = i.toString("base64");
		return {
			ok: !0,
			image: {
				originalPath: o,
				mimeType: s,
				data: c,
				dimensions: O(c, s)
			}
		};
	} catch {
		return {
			ok: !1,
			reason: "read-error",
			path: o
		};
	}
}
//#endregion
//#region src/clipboard/linux.ts
function ue(t) {
	for (let n of [{
		cmd: "wl-paste",
		args: ["--type", "image/png"]
	}, {
		cmd: "xclip",
		args: [
			"-selection",
			"clipboard",
			"-t",
			"image/png",
			"-o"
		]
	}]) {
		let r = e(n.cmd, n.args, {
			timeout: 3e3,
			encoding: "buffer",
			maxBuffer: 64 * 1024 * 1024
		});
		if (r.error || r.status !== 0 || !r.stdout || r.stdout.length === 0) continue;
		let i = r.stdout;
		if (i.length > t) return {
			ok: !1,
			reason: "too-large"
		};
		let a = b(i);
		if (!a) continue;
		let o = i.toString("base64");
		return {
			ok: !0,
			image: {
				originalPath: "clipboard.png",
				mimeType: a,
				data: o,
				dimensions: O(o, a)
			}
		};
	}
	return {
		ok: !1,
		reason: "unsupported-platform"
	};
}
//#endregion
//#region src/clipboard/macos.ts
function de(t) {
	for (let r of [{
		appleScriptClass: "PNGf",
		extension: "png"
	}, {
		appleScriptClass: "JPEG",
		extension: "jpg"
	}]) {
		let a = ee(h(), `image-paste-clipboard-${te()}.${r.extension}`);
		try {
			if (e("osascript", [
				"-e",
				`set imageData to the clipboard as «class ${r.appleScriptClass}»`,
				"-e",
				`set outputFile to open for access POSIX file ${JSON.stringify(a)} with write permission`,
				"-e",
				"set eof of outputFile to 0",
				"-e",
				"write imageData to outputFile",
				"-e",
				"close access outputFile"
			], {
				timeout: 3e3,
				stdio: "ignore"
			}).status !== 0) continue;
			let i = n(a);
			if (i.length === 0) continue;
			if (i.length > t) return {
				ok: !1,
				reason: "too-large"
			};
			let o = b(i);
			if (!o) continue;
			let s = i.toString("base64");
			return {
				ok: !0,
				image: {
					originalPath: `clipboard.${r.extension}`,
					mimeType: o,
					data: s,
					dimensions: O(s, o)
				}
			};
		} catch {
			return {
				ok: !1,
				reason: "read-error"
			};
		} finally {
			try {
				i(a);
			} catch {}
		}
	}
	return {
		ok: !1,
		reason: "empty"
	};
}
//#endregion
//#region src/clipboard/windows.ts
function fe() {
	if (process.platform === "win32") {
		try {
			if (e("pwsh", ["-Command", "exit 0"], { timeout: 1e3 }).status === 0) return "pwsh";
		} catch {}
		return "powershell.exe";
	}
	for (let e of [
		"/mnt/c/Program Files/PowerShell/7/pwsh.exe",
		"/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe",
		"/mnt/c/WINDOWS/System32/WindowsPowerShell/v1.0/powershell.exe"
	]) if (t(e)) return e;
	return "powershell.exe";
}
function pe() {
	try {
		return /microsoft|wsl/i.test(n("/proc/version", "utf8"));
	} catch {
		return !1;
	}
}
function k(t) {
	let n = fe();
	if (!n) return {
		ok: !1,
		reason: "unsupported-platform"
	};
	let r = [
		"$ErrorActionPreference = 'Stop'",
		"Add-Type -AssemblyName System.Windows.Forms | Out-Null",
		"Add-Type -AssemblyName System.Drawing | Out-Null",
		"$img = [System.Windows.Forms.Clipboard]::GetImage()",
		"if ($img -eq $null) { exit 2 }",
		"$ms = New-Object System.IO.MemoryStream",
		"$img.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)",
		"[Console]::Out.Write([Convert]::ToBase64String($ms.ToArray()))"
	].join("; ");
	try {
		let i = e(n, [
			"-NoProfile",
			"-NonInteractive",
			"-STA",
			"-Command",
			r
		], {
			timeout: 5e3,
			encoding: "utf8",
			maxBuffer: 64 * 1024 * 1024
		});
		if (i.status === 2) return {
			ok: !1,
			reason: "empty"
		};
		if (i.status !== 0) return {
			ok: !1,
			reason: "read-error",
			detail: (i.stderr || "").trim() || `PowerShell exited with code ${i.status}`
		};
		let a = (i.stdout || "").trim();
		if (!a) return {
			ok: !1,
			reason: "empty"
		};
		let o = Buffer.from(a, "base64");
		if (o.length === 0) return {
			ok: !1,
			reason: "empty"
		};
		if (o.length > t) return {
			ok: !1,
			reason: "too-large"
		};
		let s = b(o);
		return s ? {
			ok: !0,
			image: {
				originalPath: "clipboard.png",
				mimeType: s,
				data: a,
				dimensions: O(a, s)
			}
		} : {
			ok: !1,
			reason: "unsupported"
		};
	} catch (e) {
		return {
			ok: !1,
			reason: "read-error",
			detail: e instanceof Error ? e.message : String(e)
		};
	}
}
//#endregion
//#region src/clipboard/index.ts
function A(e = y) {
	return process.platform === "darwin" ? de(e) : process.platform === "win32" ? k(e) : process.platform === "linux" ? pe() ? k(e) : ue(e) : {
		ok: !1,
		reason: "unsupported-platform"
	};
}
//#endregion
//#region src/optimize/limits.ts
var j = {
	maxImageBytes: 2 * 1024 * 1024,
	maxDimension: 8e3,
	jpegQualityLadder: [
		95,
		90,
		85,
		80,
		70,
		60
	],
	shrinkLadder: [
		6e3,
		4e3,
		3e3,
		2e3
	]
}, me = 8e3, M = {
	submittedPreviewStyle: "raw",
	includeImagePathsInPrompt: !1,
	limits: j,
	customEditor: {
		enabled: !0,
		showImagePreview: !0,
		deletePlaceholderAsBlock: !0
	}
};
function N(e = {}) {
	return {
		submittedPreviewStyle: e.submittedPreviewStyle ?? M.submittedPreviewStyle,
		includeImagePathsInPrompt: e.includeImagePathsInPrompt ?? M.includeImagePathsInPrompt,
		limits: {
			...M.limits,
			...e.limits
		},
		customEditor: {
			enabled: e.customEditor?.enabled ?? M.customEditor.enabled,
			showImagePreview: e.customEditor?.showImagePreview ?? M.customEditor.showImagePreview,
			deletePlaceholderAsBlock: e.customEditor?.deletePlaceholderAsBlock ?? M.customEditor.deletePlaceholderAsBlock
		}
	};
}
//#endregion
//#region src/optimize/napi-image.ts
var P;
async function he() {
	if (P !== void 0) return P;
	try {
		P = await import("@napi-rs/image");
	} catch {
		P = null;
	}
	return P;
}
//#endregion
//#region src/optimize/index.ts
async function F(e, t, n = j) {
	let r = e.length, i = () => ({
		data: e.toString("base64"),
		mimeType: t,
		originalBytes: r,
		finalBytes: r,
		actions: [],
		changed: !1
	});
	if (r <= n.maxImageBytes && r <= 256 * 1024) return i();
	let a = await he();
	if (!a) return i();
	try {
		let t = new a.Transformer(e), o = t.metadataSync(), s = o.width ?? 0, c = o.height ?? 0;
		if (!s || !c) return i();
		let l = [], u = {
			width: s,
			height: c
		}, d = s, f = c;
		if (d > n.maxDimension || f > n.maxDimension) {
			let e = t.resize({
				width: n.maxDimension,
				height: n.maxDimension,
				fit: a.ResizeFit.Inside
			}).pngSync();
			t = new a.Transformer(e);
			let r = t.metadataSync();
			d = r.width ?? d, f = r.height ?? f, l.push(`resize to ${d}x${f} (${n.maxDimension}px cap)`);
		}
		let p = t.pngSync(), m = p.length;
		if (m <= n.maxImageBytes && l.length === 0) return i();
		if (m <= n.maxImageBytes) return {
			data: p.toString("base64"),
			mimeType: "image/png",
			originalBytes: r,
			finalBytes: p.length,
			originalDim: u,
			finalDim: {
				width: d,
				height: f
			},
			actions: l,
			changed: !0
		};
		let h = "image/jpeg", g;
		for (let e of n.jpegQualityLadder) if (g = t.jpegSync(e), g.length <= n.maxImageBytes) return l.push(`jpeg q=${e} → ${I(g.length)}`), {
			data: g.toString("base64"),
			mimeType: h,
			originalBytes: r,
			finalBytes: g.length,
			originalDim: u,
			finalDim: {
				width: d,
				height: f
			},
			actions: l,
			changed: !0
		};
		l.push(`jpeg q=${n.jpegQualityLadder[n.jpegQualityLadder.length - 1]} still ${I(g.length)} — shrinking`);
		for (let e of n.shrinkLadder) {
			if (Math.max(d, f) <= e) continue;
			let i = t.resize({
				width: e,
				height: e,
				fit: a.ResizeFit.Inside
			}).pngSync();
			t = new a.Transformer(i);
			let o = t.metadataSync(), s = o.width ?? d, c = o.height ?? f;
			for (let e of n.jpegQualityLadder) if (g = t.jpegSync(e), g.length <= n.maxImageBytes) return l.push(`resize ${s}x${c} + jpeg q=${e} → ${I(g.length)}`), {
				data: g.toString("base64"),
				mimeType: h,
				originalBytes: r,
				finalBytes: g.length,
				originalDim: u,
				finalDim: {
					width: s,
					height: c
				},
				actions: l,
				changed: !0
			};
			d = s, f = c;
		}
		return l.push(`final ${I(g.length)} — over limit`), {
			data: g.toString("base64"),
			mimeType: h,
			originalBytes: r,
			finalBytes: g.length,
			originalDim: u,
			finalDim: {
				width: d,
				height: f
			},
			actions: l,
			changed: !0
		};
	} catch {
		return i();
	}
}
function I(e) {
	return e >= 1024 * 1024 ? `${(e / 1024 / 1024).toFixed(2)}MB` : e >= 1024 ? `${(e / 1024).toFixed(0)}KB` : `${e}B`;
}
//#endregion
//#region src/ingest/extend-token.ts
function ge(e, t, n) {
	let r = t.value, i = t.end, a = n(r);
	if (a.ok || a.reason === "too-large" || !t.bare) return {
		value: r,
		end: i,
		result: a
	};
	let o = i;
	for (let t = 0; t < 8; t++) {
		let t = o;
		for (; t < e.length;) {
			let n = e[t];
			if (n === "\n" || n === "\r" || !/\s/.test(n)) break;
			t++;
		}
		if (t === o) break;
		let s = t;
		for (; s < e.length && !/\s/.test(e[s]);) s++;
		if (s === t) break;
		let c = D(e.slice(t, s));
		if (w(c)) break;
		let l = r + e.slice(o, t) + c, u = n(l);
		if (o = s, u.ok || u.reason === "too-large") return {
			value: l,
			end: s,
			result: u
		};
		r = l, i = s, a = u;
	}
	return {
		value: r,
		end: i,
		result: a
	};
}
//#endregion
//#region src/ingest/index.ts
function L(e, t) {
	let n = ce(e);
	if (n.length === 0) return {
		text: e,
		replaced: 0,
		accepted: []
	};
	let r = "", i = 0, a = 0, o = [], s = t.loadImage ?? le;
	for (let c of n) {
		if (c.start < i) continue;
		let n = ge(e, c, (e) => s(e, t.cwd));
		if (!n.result.ok) {
			n.result.reason === "too-large" && t.onReject?.(n.result);
			continue;
		}
		let l = t.store.add({
			...n.result.image,
			optimized: !1
		});
		o.push(l), l.optimizationComplete = (async () => {
			try {
				let e = await F(Buffer.from(l.data, "base64"), l.mimeType, t.limits);
				e.changed && (l.data = e.data, l.mimeType = e.mimeType, e.finalDim && (l.dimensions = {
					widthPx: e.finalDim.width,
					heightPx: e.finalDim.height
				})), l.optimized = !0, l.originalBytes = e.originalBytes, l.finalBytes = e.finalBytes, l.optimizeActions = e.actions;
			} catch {
				l.optimized = !0;
			}
		})(), r += e.slice(i, c.start) + l.placeholder, i = n.end, a++;
	}
	return a === 0 ? {
		text: e,
		replaced: 0,
		accepted: []
	} : (r += e.slice(i), {
		text: r,
		replaced: a,
		accepted: o
	});
}
function R(e, t, n = []) {
	return [...n, ...e.matchingPlaceholders(t).map((e) => ({
		type: "image",
		mimeType: e.mimeType,
		data: e.data
	}))];
}
function _e(e, t) {
	return t.length === 0 ? e : `${e}\n\nAttached image paths:\n${t.map((e) => `- ${e.placeholder}: ${e.originalPath}`).join("\n")}`;
}
function z(e, t) {
	t && e.reason === "too-large" && t(`image-paste: image is too large and was not attached: ${e.path}`);
}
//#endregion
//#region src/editor/segmentation.ts
var B = /\[#image \d+\]/g, V = /\[paste #(\d+)( (\+\d+ lines|\d+ chars))?\]/g, H = new Intl.Segmenter();
function U(e, t) {
	let n = [];
	for (let r of e.matchAll(V)) {
		let e = Number.parseInt(r[1], 10);
		t.has(e) && n.push({
			start: r.index,
			end: r.index + r[0].length
		});
	}
	for (let t of e.matchAll(B)) {
		let e = t[0];
		n.push({
			start: t.index,
			end: t.index + e.length
		});
	}
	return n.sort((e, t) => e.start - t.start || e.end - t.end);
}
function W(e, t, n = /* @__PURE__ */ new Set()) {
	let r = U(e, n);
	if (r.length === 0) return [...H.segment(e)];
	let i = [], a = 0;
	for (let t of H.segment(e)) {
		for (; a < r.length && r[a].end <= t.index;) a++;
		let n = r[a];
		if (n && t.index >= n.start && t.index < n.end) {
			t.index === n.start && i.push({
				segment: e.slice(n.start, n.end),
				index: n.start,
				input: e
			});
			continue;
		}
		i.push(t);
	}
	return i;
}
//#endregion
//#region src/editor/placeholder.ts
function G(e, t, n, r) {
	let i = t[n.line] ?? "";
	for (let t of i.matchAll(B)) {
		let i = t[0], a = t.index, o = a + i.length, s = e.get(i);
		if (!(!s && r !== "hover") && (r === "hover" && n.col >= a && n.col < o || r === "backspace" && n.col > a && n.col <= o || r === "delete" && n.col >= a && n.col < o)) return {
			attachment: s,
			placeholder: i,
			line: n.line,
			start: a,
			end: o
		};
	}
}
//#endregion
//#region src/editor/paste.ts
var K = "\x1B[200~", q = "\x1B[201~", J = class {
	static PASTE_START = K;
	static PASTE_END = q;
	buffer;
	isPending() {
		return this.buffer !== void 0;
	}
	feed(e) {
		let t = this.buffer !== void 0;
		if (this.buffer === void 0) {
			let n = e.indexOf(K);
			if (n === -1) return null;
			let r = e.slice(0, n);
			if (this.buffer = e.slice(n + 6), !this.buffer.includes("\x1B[201~")) return r ? {
				prefix: r,
				content: "",
				remaining: "",
				wasBuffered: t
			} : null;
		} else if (this.buffer += e, !this.buffer.includes("\x1B[201~")) return null;
		let n = this.buffer.indexOf(q), r = this.buffer.slice(0, n), i = this.buffer.slice(n + 6);
		return this.buffer = void 0, {
			prefix: "",
			content: r,
			remaining: i,
			wasBuffered: t
		};
	}
	reset() {
		this.buffer = void 0;
	}
}, Y = class extends ne {
	imagePasteKeybindings;
	options;
	editorPasteBuffer = new J();
	activePreviewPlaceholder;
	constructor(e, t, n, r) {
		super(e, t, n), this.imagePasteKeybindings = n, this.options = r, this.installAtomicImageSegmentation(), this.onPasteImage = () => {
			this.handlePasteClipboardImage();
		};
	}
	insertTextAtCursor(e) {
		let t = this.transform(e);
		super.insertTextAtCursor(t.replaced > 0 ? t.text : e), this.updateCursorPreview();
	}
	handleInput(e) {
		this.handleBracketedPaste(e) || this.handleAtomicPlaceholderNavigation(e) || this.options.deletePlaceholderAsBlock && this.handleAtomicPlaceholderDelete(e) || (super.handleInput(e), this.updateCursorPreview());
	}
	clearCursorPreview() {
		this.activePreviewPlaceholder = void 0, this.options.setCursorPreview(void 0);
	}
	installAtomicImageSegmentation() {
		let e = this;
		e.segment = (t) => W(t, this.options.store, new Set(e.pastes?.keys() ?? []));
	}
	async handlePasteClipboardImage() {
		let e = await this.options.pasteClipboardImage?.();
		e && (super.insertTextAtCursor(e.placeholder), this.updateCursorPreview(), this.tui.requestRender());
	}
	handleBracketedPaste(e) {
		let t = this.editorPasteBuffer.feed(e);
		if (t === null) return !!this.editorPasteBuffer.isPending();
		let { prefix: n, content: r, remaining: i, wasBuffered: a } = t, o = this.transform(r);
		return o.replaced === 0 ? (super.handleInput(a ? `${J.PASTE_START}${r}${J.PASTE_END}${i}` : e), this.updateCursorPreview(), !0) : (n && super.handleInput(n), super.insertTextAtCursor(o.text), i && super.handleInput(i), this.updateCursorPreview(), !0);
	}
	handleAtomicPlaceholderNavigation(e) {
		let t = this.imagePasteKeybindings.matches(e, "tui.editor.cursorLeft"), n = this.imagePasteKeybindings.matches(e, "tui.editor.cursorRight");
		if (!t && !n) return !1;
		let r = this.getLines()[this.getCursor().line] ?? "", i = this.getCursor(), a = [...r.matchAll(B)], o = n ? a.find((e) => i.col >= e.index && i.col < e.index + e[0].length) : a.find((e) => i.col > e.index && i.col <= e.index + e[0].length);
		return o ? (this.setCursor(o.index + (n ? o[0].length : 0)), this.updateCursorPreview(), this.tui.requestRender(), !0) : !1;
	}
	handleAtomicPlaceholderDelete(e) {
		let t = this.imagePasteKeybindings.matches(e, "tui.editor.deleteCharBackward"), n = this.imagePasteKeybindings.matches(e, "tui.editor.deleteCharForward");
		if (!t && !n || n && this.getText().length === 0) return !1;
		let r = G(this.options.store, this.getLines(), this.getCursor(), t ? "backspace" : "delete");
		return r ? (this.deleteLineRange(r.line, r.start, r.end), this.updateCursorPreview(), !0) : !1;
	}
	setCursor(e) {
		let t = this;
		t.setCursorCol ? t.setCursorCol(e) : t.state.cursorCol = e;
	}
	deleteLineRange(e, t, n) {
		let r = this;
		r.pushUndoSnapshot?.();
		let i = r.state.lines[e] ?? "";
		r.state.lines[e] = i.slice(0, t) + i.slice(n), r.state.cursorLine = e, this.setCursor(t), r.lastAction = null, r.historyIndex = -1, this.onChange?.(this.getText()), this.tui.requestRender();
	}
	transform(e) {
		return L(e, {
			cwd: this.options.cwd,
			store: this.options.store,
			onReject: (e) => z(e, this.options.notify),
			limits: this.options.limits
		});
	}
	updateCursorPreview() {
		let e = G(this.options.store, this.getLines(), this.getCursor(), "hover"), t = e?.attachment?.placeholder;
		t !== this.activePreviewPlaceholder && (this.activePreviewPlaceholder = t, this.options.setCursorPreview(e?.attachment));
	}
};
//#endregion
//#region src/preview/cursor.ts
function ve(e, t, n) {
	let r = Math.max(1, t), i = n(`Attached ${e.placeholder} ${e.originalPath}`);
	return p(i) > r ? f(i, r, "") : i;
}
var X = class {
	attachment;
	theme;
	image;
	constructor(e, t) {
		this.attachment = e, this.theme = t, this.image = this.createImage(e);
	}
	render(e) {
		let t = this.constrainedImageWidth(e);
		return this.image = this.createImage(this.attachment, t), [this.headerLine(e), ...this.image.render(t + 2)];
	}
	invalidate() {
		this.image.invalidate();
	}
	headerLine(e) {
		return ve(this.attachment, e, this.theme.title);
	}
	createImage(e, t = 60) {
		return new s(e.data, e.mimeType, { fallbackColor: this.theme.accent }, {
			maxWidthCells: t,
			filename: e.placeholder
		}, e.dimensions);
	}
	constrainedImageWidth(e) {
		let t = Math.max(1, Math.min(60, e - 2)), n = this.attachment.dimensions;
		if (!n || n.widthPx <= 0 || n.heightPx <= 0) return t;
		let r = u(), i = Math.floor(14 * r.heightPx * n.widthPx / (n.heightPx * r.widthPx));
		return Math.max(1, Math.min(t, i));
	}
};
//#endregion
//#region src/preview/chat.ts
function Z(e, t, n) {
	let r = Math.max(1, t), i = n(`Attached ${e.placeholder} ${e.originalPath}`);
	return p(i) > r ? f(i, r, "") : i;
}
var Q = class {
	attachments;
	theme;
	options;
	images;
	constructor(e, t, n = {}) {
		this.attachments = e, this.theme = t, this.options = n, this.images = e.map((e) => new s(e.data, e.mimeType, t, {
			maxWidthCells: 60,
			maxHeightCells: 16,
			filename: e.placeholder
		}));
	}
	invalidate() {
		for (let e of this.images) e.invalidate();
	}
	render(e) {
		return this.options.style === "collapsible" ? this.renderCollapsible(e) : this.renderRaw(e);
	}
	renderRaw(e) {
		let t = [], n = Math.max(1, e);
		for (let e = 0; e < this.attachments.length; e++) {
			let r = this.attachments[e];
			t.push(Z(r, n, this.theme.fallbackColor)), t.push(...this.images[e].render(n));
		}
		return t;
	}
	renderCollapsible(e) {
		let t = new o();
		t.addChild(new c(1));
		let n = new a(1, 1, this.theme.background);
		t.addChild(n);
		let r = this.theme.title ?? this.theme.fallbackColor, i = this.theme.muted ?? this.theme.fallbackColor, s = this.attachments.length === 1 ? `Attached ${this.attachments[0].placeholder}` : `Attached ${this.attachments.length} images`, u = this.options.expanded ? " (ctrl+o to collapse)" : " (ctrl+o to expand)";
		n.addChild(new l(`${r(s)}${i(u)}`, 0, 0));
		for (let t of this.attachments) n.addChild(new l(Z(t, e, i), 0, 0));
		let d = t.render(e);
		if (!this.options.expanded) return d;
		let f = Math.max(1, e);
		for (let e = 0; e < this.attachments.length; e++) d.push(...this.images[e].render(f));
		return d;
	}
}, $ = class {
	nextId = 1;
	attachments = /* @__PURE__ */ new Map();
	clear() {
		this.nextId = 1, this.attachments.clear();
	}
	list() {
		return [...this.attachments.values()].sort((e, t) => e.id - t.id);
	}
	add(e) {
		let t = this.nextId++, n = {
			...e,
			id: t,
			placeholder: `[#image ${t}]`,
			createdAt: Date.now()
		};
		return this.attachments.set(n.placeholder, n), n;
	}
	get(e) {
		return this.attachments.get(e);
	}
	matchingPlaceholders(e) {
		return this.list().map((t) => ({
			attachment: t,
			index: e.indexOf(t.placeholder)
		})).filter((e) => e.index >= 0).sort((e, t) => e.index - t.index).map((e) => e.attachment);
	}
};
//#endregion
//#region src/terminal-input/index.ts
function ye(e) {
	let t, n = (t) => L(t, {
		cwd: e.cwd,
		store: e.store,
		loadImage: e.loadImage,
		onReject: (t) => z(t, e.notify)
	});
	return (r) => {
		let i = "", a = t !== void 0;
		if (t === void 0) {
			let e = r.indexOf(K);
			if (e === -1) return;
			if (i = r.slice(0, e), t = r.slice(e + K.length), !t.includes("\x1B[201~")) return i ? { data: i } : { consume: !0 };
		} else if (t += r, !t.includes("\x1B[201~")) return { consume: !0 };
		let o = t.indexOf(q), s = t.slice(0, o), c = t.slice(o + q.length);
		t = void 0;
		let l = n(s);
		return l.replaced === 0 ? a ? { data: `${K}${s}${q}${c}` } : void 0 : (e.onAccept?.(l.accepted), { data: `${i}${l.text}${c}` });
	};
}
//#endregion
//#region src/index.ts
function be(e = {}) {
	return (t) => xe(t, e);
}
function xe(e, t = {}) {
	let n = N(t), r = new $(), i = [], a, o;
	e.registerMessageRenderer("image-paste-preview", (e, t, i) => {
		let a = e.details?.placeholders ?? [], o = r.list().filter((e) => a.includes(e.placeholder));
		if (o.length !== 0) return new Q(o, {
			fallbackColor: (e) => i.fg("muted", e),
			background: (e) => i.bg("toolSuccessBg", e),
			title: (e) => i.fg("toolTitle", i.bold(e)),
			muted: (e) => i.fg("muted", e)
		}, {
			expanded: t.expanded,
			style: n.submittedPreviewStyle
		});
	}), e.on("session_start", (e, t) => {
		if (r.clear(), i = [], t.hasUI) {
			if (o?.(), o = void 0, a?.clearCursorPreview(), a = void 0, t.ui.setWidget("image-paste-cursor-preview", void 0, { placement: "aboveEditor" }), !n.customEditor.enabled) {
				o = t.ui.onTerminalInput(ye({
					cwd: t.cwd,
					store: r,
					notify: (e) => t.ui.notify(e, "warning")
				}));
				return;
			}
			t.ui.setEditorComponent((e, i, o) => (a = new Y(e, i, o, {
				cwd: t.cwd,
				store: r,
				notify: (e) => t.ui.notify(e, "warning"),
				deletePlaceholderAsBlock: n.customEditor.deletePlaceholderAsBlock,
				limits: n.limits,
				pasteClipboardImage: () => {
					let e = A();
					if (!e.ok) {
						e.reason !== "empty" && e.reason !== "unsupported-platform" && t.ui.notify("image-paste: clipboard image could not be attached", "warning");
						return;
					}
					return r.add({
						...e.image,
						optimized: !1
					});
				},
				setCursorPreview: (e) => {
					n.customEditor.showImagePreview && t.ui.setWidget("image-paste-cursor-preview", e ? (t, n) => new X(e, {
						title: (e) => n.fg("accent", e),
						muted: (e) => n.fg("muted", e),
						accent: (e) => n.fg("accent", e)
					}) : void 0, { placement: "aboveEditor" });
				}
			}), a));
		}
	}), e.on("session_shutdown", (e, t) => {
		i = [], t.hasUI && (o?.(), o = void 0, a?.clearCursorPreview(), a = void 0, t.ui.setWidget("image-paste-cursor-preview", void 0, { placement: "aboveEditor" }), t.ui.setEditorComponent(void 0)), r.clear();
	});
	function s(e) {
		let t = e.map((e) => e.placeholder);
		return {
			customType: "image-paste-preview",
			content: `(attachment preview: ${t.join(", ")})`,
			display: !0,
			details: { placeholders: t }
		};
	}
	e.on("input", async (t, o) => {
		if (t.source === "extension") return { action: "continue" };
		o.hasUI && a?.clearCursorPreview();
		let c = r.matchingPlaceholders(t.text);
		if (c.length === 0) return { action: "continue" };
		o.isIdle() ? i = c : e.sendMessage(s(c), { deliverAs: "followUp" }), await Promise.all(c.map((e) => e.optimizationComplete).filter((e) => e !== void 0));
		let l = R(r, t.text, t.images);
		return {
			action: "transform",
			text: n.includeImagePathsInPrompt ? _e(t.text, c) : t.text,
			images: l
		};
	}), e.on("before_agent_start", () => {
		if (i.length === 0) return;
		let e = s(i);
		return i = [], { message: e };
	});
}
//#endregion
export { me as ANTHROPIC_MAX_DIMENSION, $ as AttachmentStore, X as CursorImagePreviewWidget, M as DEFAULT_IMAGE_PASTE_CONFIG, j as DEFAULT_LIMITS, re as EXTENSION_NAME, Y as ImagePasteEditor, Q as ImagePreviewMessage, y as MAX_IMAGE_BYTES, q as PASTE_END, V as PASTE_MARKER_REGEX, K as PASTE_START, B as PLACEHOLDER_REGEX, J as PasteBuffer, _e as appendImagePathContext, U as atomicSpansForText, H as baseSegmenter, be as createImagePaste, ye as createImagePasteTerminalInputHandler, xe as default, z as describeReject, b as detectImageMimeType, G as findPlaceholderAtCursor, Z as formatAttachmentLine, I as formatBytes, R as imagesForText, F as optimizeImageBytes, A as readClipboardImage, L as replaceImagePathsInText, N as resolveImagePasteConfig, W as segmentTextWithAtomicImages };
