/* =========================================================
   金沢工業大学 陸上競技部 サイト編集ツール ローカルサーバー (Node.js)
   外部パッケージ不要（標準モジュールのみ）・127.0.0.1 限定バインド
   ========================================================= */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { exec } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const ADMIN_DIR = __dirname;
const BACKUP_DIR = path.join(ADMIN_DIR, "backups");
const MODIFIED_LOG = path.join(ADMIN_DIR, "changed-files.json");
// 大学サーバーへ送るファイルだけをまとめるフォルダ（この中身をそのままFTPでアップロードする）
const UPLOAD_DIR_NAME = "_アップロード用";
const UPLOAD_DIR = path.join(ROOT, UPLOAD_DIR_NAME);
const SESSION_TOKEN = crypto.randomBytes(24).toString("hex");
const NO_OPEN = process.argv.includes("--no-open");
const PORT_ARG = (process.argv.find((a) => a.startsWith("--port=")) || "").split("=")[1];
const PREFERRED_PORT = PORT_ARG ? parseInt(PORT_ARG, 10) : 3847;

const ALLOWED_TEXT_FILES = new Set([
  "js/data/news.js",
  "js/data/members.js",
  "js/data/schedule.js",
  "js/data/results.js",
  "js/data/records.js",
  "index.html",
  "news.html",
  "activity.html",
  "member.html",
  "schedule.html",
  "result.html",
  "University Record.html",
  "University Record_woman.html",
  "sinnyusei.html",
  "inquiry.html"
]);

const UPLOAD_PATH_RE = /^(img\/(news|top|photo)\/[A-Za-z0-9_.-]+\.(webp|jpg|jpeg|png)|file\/(news\/)?[A-Za-z0-9_.-]+\.pdf)$/;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8"
};

function safeResolve(relPath) {
  const normalized = String(relPath || "").replace(/\\/g, "/").replace(/^\/+/, "");
  const full = path.resolve(ROOT, normalized);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  return { normalized, full };
}

/* フォルダごと削除する。
   ※ Node.js 24 の fs.rmSync は、パスにカタカナ（例: 「サイト」「アップロード」）が入っていると
     Windows で強制終了してしまう不具合があるため、使わずに自前で消します。 */
function removeTree(p) {
  let st;
  try { st = fs.lstatSync(p); } catch (_) { return; }
  if (st.isDirectory()) {
    for (const name of fs.readdirSync(p)) removeTree(path.join(p, name));
    fs.rmdirSync(p);
  } else {
    fs.unlinkSync(p);
  }
}

function pad2(n) {
  return (n < 10 ? "0" : "") + n;
}

function timestampId() {
  const d = new Date();
  return (
    d.getFullYear() +
    pad2(d.getMonth() + 1) +
    pad2(d.getDate()) +
    "_" +
    pad2(d.getHours()) +
    pad2(d.getMinutes()) +
    pad2(d.getSeconds())
  );
}

function scanMedia() {
  const images = [];
  const pdfs = [];

  function walk(relDir, exts, out) {
    const absDir = path.join(ROOT, relDir);
    if (!fs.existsSync(absDir)) return;
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      const rel = relDir ? relDir + "/" + entry.name : entry.name;
      if (entry.isDirectory()) {
        if (rel === "_admin" || entry.name.startsWith(".")) continue;
        walk(rel, exts, out);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (exts.includes(ext)) {
          const st = fs.statSync(path.join(ROOT, rel));
          out.push({ path: rel, size: st.size, mtime: st.mtimeMs });
        }
      }
    }
  }

  walk("img", [".webp", ".jpg", ".jpeg", ".png", ".gif"], images);
  walk("file", [".pdf"], pdfs);
  images.sort((a, b) => b.mtime - a.mtime);
  pdfs.sort((a, b) => b.mtime - a.mtime);
  return { images, pdfs };
}

function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  const list = [];
  for (const entry of fs.readdirSync(BACKUP_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const metaPath = path.join(BACKUP_DIR, entry.name, "meta.json");
    if (!fs.existsSync(metaPath)) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      list.push(meta);
    } catch (_) {}
  }
  list.sort((a, b) => String(b.id).localeCompare(String(a.id)));
  return list;
}

function pruneBackups(maxCount) {
  if (!fs.existsSync(BACKUP_DIR)) return;
  const dirs = fs
    .readdirSync(BACKUP_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .reverse();
  for (const old of dirs.slice(maxCount)) {
    try {
      removeTree(path.join(BACKUP_DIR, old));
    } catch (_) {}
  }
}

function readChangedLog() {
  if (!fs.existsSync(MODIFIED_LOG)) return [];
  try {
    return JSON.parse(fs.readFileSync(MODIFIED_LOG, "utf8")) || [];
  } catch (_) {
    return [];
  }
}

function recordChangedFiles(paths) {
  const existing = new Map(readChangedLog().map((x) => [x.path, x]));
  const now = new Date().toISOString();
  for (const p of paths) {
    existing.set(p, { path: p, updatedAt: now });
  }
  const arr = Array.from(existing.values()).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  fs.mkdirSync(ADMIN_DIR, { recursive: true });
  fs.writeFileSync(MODIFIED_LOG, JSON.stringify(arr, null, 2), "utf8");
  return arr;
}

function createBackup(filePaths, label) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  let id = timestampId();
  let dir = path.join(BACKUP_DIR, id);
  let seq = 1;
  while (fs.existsSync(dir)) {
    id = timestampId() + "_" + seq++;
    dir = path.join(BACKUP_DIR, id);
  }
  fs.mkdirSync(dir, { recursive: true });
  const saved = [];
  for (const rel of filePaths) {
    const src = path.join(ROOT, rel);
    if (!fs.existsSync(src)) continue;
    const dst = path.join(dir, "files", rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    saved.push(rel);
  }
  const meta = {
    id,
    createdAt: new Date().toISOString(),
    label: String(label || "手動保存"),
    files: saved
  };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 2), "utf8");
  pruneBackups(25);
  return meta;
}

/* サーバーに置かれるファイルの合計サイズ（大学サーバーの容量上限 100MB の目安） */
function isLocalOnlyRootEntry(name) {
  return name.startsWith("_") || name.startsWith(".") || /\.(bat|cmd|ps1)$/i.test(name) || /使い方ガイド/.test(name);
}

function computeSiteBytes() {
  let total = 0;
  function walk(abs, isRoot) {
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      if (isRoot && isLocalOnlyRootEntry(entry.name)) continue;
      if (entry.name.startsWith(".")) continue;
      const p = path.join(abs, entry.name);
      if (entry.isDirectory()) walk(p, false);
      else if (entry.isFile()) {
        try { total += fs.statSync(p).size; } catch (_) {}
      }
    }
  }
  try { walk(ROOT, true); } catch (_) {}
  return total;
}

/* 未アップロードの変更ファイルだけを「_アップロード用」フォルダへ、フォルダ構造ごとコピーする */
function exportUploadFolder() {
  const list = readChangedLog();
  removeTree(UPLOAD_DIR);
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const copied = [];
  const missing = [];
  for (const item of list) {
    const r = safeResolve(item.path);
    if (!r || r.normalized.startsWith("_") || !fs.existsSync(r.full) || !fs.statSync(r.full).isFile()) {
      missing.push(item.path);
      continue;
    }
    const dst = path.join(UPLOAD_DIR, r.normalized);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(r.full, dst);
    copied.push(r.normalized);
  }
  return { copied, missing };
}

function openFolder(dir) {
  if (NO_OPEN) return; // --no-open（動作テスト用）のときはウィンドウを開かない
  if (process.platform === "win32") exec(`explorer "${dir}"`, () => {});
  else if (process.platform === "darwin") exec(`open "${dir}"`, () => {});
  else exec(`xdg-open "${dir}"`, () => {});
}

function writeAtomicUtf8(fullPath, content) {
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const tmp = fullPath + ".kit_tmp_" + process.pid;
  fs.writeFileSync(tmp, content, { encoding: "utf8" });
  fs.renameSync(tmp, fullPath);
}

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": body.length
  });
  res.end(body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error("ファイルサイズが大きすぎます（上限 50MB）"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error("JSONの形式が不正です"));
      }
    });
    req.on("error", reject);
  });
}

function isLocalHostHeader(req) {
  const host = String(req.headers.host || "");
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host);
}

const server = http.createServer(async (req, res) => {
  try {
    if (!isLocalHostHeader(req)) {
      sendJson(res, 403, { ok: false, error: "Forbidden host" });
      return;
    }

    const parsedUrl = new URL(req.url, "http://127.0.0.1");
    const pathname = decodeURIComponent(parsedUrl.pathname);

    if (pathname.startsWith("/_admin/api/")) {
      if (req.method === "GET" && pathname === "/_admin/api/info") {
        const media = scanMedia();
        sendJson(res, 200, {
          ok: true,
          token: SESSION_TOKEN,
          engine: "node",
          images: media.images,
          pdfs: media.pdfs,
          backups: listBackups(),
          changedFiles: readChangedLog(),
          siteBytes: computeSiteBytes(),
          uploadDirName: UPLOAD_DIR_NAME,
          uploadDirExists: fs.existsSync(UPLOAD_DIR)
        });
        return;
      }

      if (req.method !== "POST") {
        sendJson(res, 405, { ok: false, error: "Method not allowed" });
        return;
      }

      if (req.headers["x-kit-token"] !== SESSION_TOKEN) {
        sendJson(res, 403, { ok: false, error: "セッションが無効です。ページを再読み込みしてください。" });
        return;
      }

      if (pathname === "/_admin/api/upload") {
        const body = await readJsonBody(req, 55 * 1024 * 1024);
        const rel = String(body.path || "").replace(/\\/g, "/").replace(/^\/+/, "");
        if (!UPLOAD_PATH_RE.test(rel)) {
          sendJson(res, 400, { ok: false, error: "許可されていない保存先またはファイル名です: " + rel });
          return;
        }
        const resolved = safeResolve(rel);
        if (!resolved) {
          sendJson(res, 400, { ok: false, error: "不正なパスです" });
          return;
        }
        const b64 = String(body.base64 || "").replace(/^data:[^;]+;base64,/, "");
        const buf = Buffer.from(b64, "base64");
        if (!buf.length) {
          sendJson(res, 400, { ok: false, error: "空のファイルは保存できません" });
          return;
        }
        if (fs.existsSync(resolved.full)) {
          createBackup([resolved.normalized], "ファイル上書き前の自動バックアップ: " + resolved.normalized);
        }
        fs.mkdirSync(path.dirname(resolved.full), { recursive: true });
        const tmp = resolved.full + ".kit_tmp_" + process.pid;
        fs.writeFileSync(tmp, buf);
        fs.renameSync(tmp, resolved.full);
        const changedFiles = recordChangedFiles([resolved.normalized]);
        sendJson(res, 200, { ok: true, path: resolved.normalized, size: buf.length, changedFiles });
        return;
      }

      if (pathname === "/_admin/api/save") {
        const body = await readJsonBody(req, 20 * 1024 * 1024);
        const files = body.files || {};
        const keys = Object.keys(files);
        if (!keys.length) {
          sendJson(res, 400, { ok: false, error: "保存対象のファイルがありません" });
          return;
        }
        for (const k of keys) {
          if (!ALLOWED_TEXT_FILES.has(k)) {
            sendJson(res, 400, { ok: false, error: "書き込み許可されていないファイルです: " + k });
            return;
          }
        }
        const backup = createBackup(keys, body.label || "サイト更新の保存");
        for (const k of keys) {
          const resolved = safeResolve(k);
          writeAtomicUtf8(resolved.full, String(files[k]));
        }
        const changedFiles = recordChangedFiles(keys);
        sendJson(res, 200, {
          ok: true,
          backup,
          savedFiles: keys,
          backups: listBackups(),
          changedFiles
        });
        return;
      }

      if (pathname === "/_admin/api/restore") {
        const body = await readJsonBody(req, 1024 * 1024);
        const id = String(body.backupId || "");
        if (!/^\d{8}_\d{6}(_\d+)?$/.test(id)) {
          sendJson(res, 400, { ok: false, error: "不正なバックアップIDです" });
          return;
        }
        const bDir = path.join(BACKUP_DIR, id);
        const metaPath = path.join(bDir, "meta.json");
        if (!fs.existsSync(metaPath)) {
          sendJson(res, 404, { ok: false, error: "指定されたバックアップが見つかりません" });
          return;
        }
        const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
        createBackup(meta.files || [], "復元前の自動バックアップ (" + id + " へ復元)");
        const restored = [];
        for (const rel of meta.files || []) {
          const resolved = safeResolve(rel);
          const src = path.join(bDir, "files", rel);
          if (resolved && fs.existsSync(src)) {
            fs.mkdirSync(path.dirname(resolved.full), { recursive: true });
            fs.copyFileSync(src, resolved.full);
            restored.push(rel);
          }
        }
        const changedFiles = recordChangedFiles(restored);
        sendJson(res, 200, { ok: true, restored, backups: listBackups(), changedFiles });
        return;
      }

      if (pathname === "/_admin/api/clear-changed") {
        if (fs.existsSync(MODIFIED_LOG)) fs.unlinkSync(MODIFIED_LOG);
        // アップロードが終わったので、まとめ用フォルダも片付ける
        removeTree(UPLOAD_DIR);
        sendJson(res, 200, { ok: true, changedFiles: [] });
        return;
      }

      if (pathname === "/_admin/api/export-upload") {
        const result = exportUploadFolder();
        if (result.copied.length) openFolder(UPLOAD_DIR);
        sendJson(res, 200, { ok: true, copied: result.copied, missing: result.missing, dirName: UPLOAD_DIR_NAME });
        return;
      }

      if (pathname === "/_admin/api/open-folder") {
        const body = await readJsonBody(req, 1024 * 16);
        const which = String(body.which || "");
        const target = which === "upload" ? UPLOAD_DIR : which === "site" ? ROOT : null;
        if (!target || !fs.existsSync(target)) {
          sendJson(res, 404, { ok: false, error: "フォルダが見つかりません" });
          return;
        }
        openFolder(target);
        sendJson(res, 200, { ok: true });
        return;
      }

      sendJson(res, 404, { ok: false, error: "Unknown API endpoint" });
      return;
    }

    // 静的ファイル配信
    let relPath = pathname;
    if (relPath === "/") relPath = "/index.html";
    else if (relPath === "/_admin" || relPath === "/_admin/") relPath = "/_admin/index.html";

    const resolved = safeResolve(relPath);
    if (!resolved || resolved.normalized.startsWith("_admin/backups/")) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    let target = resolved.full;
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      target = path.join(target, "index.html");
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(target).toLowerCase();
    const contentType = MIME[ext] || "application/octet-stream";
    const data = fs.readFileSync(target);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Content-Length": data.length
    });
    res.end(data);
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err && err.message ? err.message : String(err) });
  }
});

function listenOnAvailablePort(port, triesLeft) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && triesLeft > 0) {
      listenOnAvailablePort(port + 1, triesLeft - 1);
    } else {
      console.error("サーバーの起動に失敗しました:", err.message);
      process.exit(1);
    }
  });
  server.listen(port, "127.0.0.1", () => {
    const addr = server.address();
    const url = `http://127.0.0.1:${addr.port}/_admin/`;
    console.log("=========================================================");
    console.log("  金沢工業大学 陸上競技部 サイト編集ツール");
    console.log("");
    console.log("  ブラウザで編集画面が自動で開きます。");
    console.log("  開かないときは、このアドレスをブラウザに貼り付けてください:");
    console.log("    " + url);
    console.log("---------------------------------------------------------");
    console.log("  ※ 編集している間は、この黒い画面を閉じないでください。");
    console.log("  ※ 終わったら「保存」してから、ブラウザとこの画面を閉じてOKです。");
    console.log("  ※ このパソコンの中だけで動いています（外からは見えません）。");
    console.log("=========================================================");
    if (!NO_OPEN) {
      if (process.platform === "win32") exec(`start "" "${url}"`);
      else if (process.platform === "darwin") exec(`open "${url}"`);
      else exec(`xdg-open "${url}"`);
    }
  });
}

listenOnAvailablePort(PREFERRED_PORT, 20);
