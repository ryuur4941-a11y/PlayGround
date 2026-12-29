#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
STATIC_DIR="${STATIC_DIR:-$PROJECT_DIR/dist}"

run() {
  /usr/bin/time -p "$@"
}

[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT > 0 && PORT < 65536 )) || { echo "Invalid PORT: $PORT" >&2; exit 1; }
case "$STATIC_DIR" in
  "$PROJECT_DIR"/*) ;;
  *) echo "STATIC_DIR must be inside $PROJECT_DIR" >&2; exit 1 ;;
esac

HAS_BUILD=false
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if [[ -f "$PROJECT_DIR/package-lock.json" || -f "$PROJECT_DIR/npm-shrinkwrap.json" ]]; then
    run npm ci --no-audit --no-fund
  else
    run npm install --no-audit --no-fund
  fi
  if run node -e 'const p=require(process.argv[1]); process.exit(p.scripts?.build ? 0 : 1)' "$PROJECT_DIR/package.json"; then
    run npm run build
    HAS_BUILD=true
  fi
fi

# For a plain static app, publish the root source files into the in-project dist directory.
if [[ "$HAS_BUILD" == false && -f "$PROJECT_DIR/index.html" && "$STATIC_DIR" != "$PROJECT_DIR" ]]; then
  run mkdir -p "$STATIC_DIR"
  run cp "$PROJECT_DIR/index.html" "$STATIC_DIR/index.html"
  for asset in styles.css game.js; do
    if [[ -f "$PROJECT_DIR/$asset" ]]; then
      run cp "$PROJECT_DIR/$asset" "$STATIC_DIR/$asset"
    fi
  done
fi

if [[ ! -f "$STATIC_DIR/index.html" ]]; then
  if [[ -f "$PROJECT_DIR/index.html" ]]; then
    STATIC_DIR="$PROJECT_DIR"
  else
    # Keep a clean project bootable while its actual app source is being supplied.
    run mkdir -p "$STATIC_DIR"
    run node --input-type=module - "$STATIC_DIR/index.html" <<'NODE'
import { writeFile } from 'node:fs/promises'
const destination = process.argv[2]
const page = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#101619"><title>日本レースゲーム — 準備中</title>
<style>
:root{color-scheme:dark;font-family:Inter,"Noto Sans JP",system-ui,sans-serif;background:#101619;color:#f4f1e8}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 110%,#244345 0,transparent 58%),linear-gradient(145deg,#11191c,#080c0e)}main{width:min(920px,calc(100% - 32px));padding:clamp(28px,6vw,72px);border:1px solid #ffffff20;border-radius:26px;background:#111b1dcc;box-shadow:0 30px 100px #0008;position:relative;overflow:hidden}main:after{content:"";position:absolute;right:-60px;top:80px;width:42%;height:2px;background:#ff563d;transform:rotate(-26deg);box-shadow:0 18px #ff563d55,0 -18px #ff563d33}p{color:#ff735e;letter-spacing:.22em;font-size:.8rem;font-weight:800}h1{font-size:clamp(2.2rem,7vw,5.3rem);line-height:1.04;margin:20px 0 16px;max-width:680px}h1 span{color:#ff654c}.lead{color:#c6d0cc;line-height:1.8;max-width:590px}.status{margin-top:34px;padding:18px 20px;border-left:3px solid #ff654c;background:#ffffff09;color:#dfe7e3;line-height:1.7}.track{height:45px;margin-top:38px;position:relative;border-top:1px solid #ffffff22;border-bottom:1px solid #ffffff22;transform:skewY(-7deg);background:repeating-linear-gradient(90deg,transparent 0 54px,#ffffff1b 54px 58px,transparent 58px 112px)}.track:before{content:"";position:absolute;left:8%;right:8%;top:21px;border-top:2px dashed #cbd4ce66}.mark{display:inline-block;margin-top:24px;color:#91aaa2;font-size:.78rem;letter-spacing:.12em}@media(max-width:600px){main{padding:30px 24px}main:after{width:35%;right:-25px;top:46px}.track{margin-top:28px}}
</style></head><body><main><p>JAPAN · ARCADE RACING</p><h1>街の鼓動を、<br><span>走り抜けろ。</span></h1><div class="lead">日本の峠とサーキットを舞台にしたレースゲームのプロジェクトです。</div><div class="status"><strong>プロジェクトの起動確認</strong><br>まだゲームのソースファイルがありません。アプリの index.html または package.json とビルド設定を追加すると、ここにゲームが表示されます。</div><div class="track" aria-hidden="true"></div><span class="mark">ENGINE READY · GAME CONTENT NOT FOUND</span></main></body></html>`
await writeFile(destination, page)
NODE
    STATIC_DIR="$PROJECT_DIR/dist"
  fi
fi

[[ -f "$STATIC_DIR/index.html" ]] || { echo "Static directory has no index.html: $STATIC_DIR" >&2; exit 1; }

if [[ -n "${OPENCODE_WEB_DIR:-}" ]]; then
  run mkdir -p "$OPENCODE_WEB_DIR"
  run node --input-type=module - "$PROJECT_DIR" "$STATIC_DIR" "$OPENCODE_WEB_DIR/deployment-output.json" <<'NODE'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const [project, directory, output] = process.argv.slice(2)
await writeFile(output, JSON.stringify({ project: resolve(project), directory: resolve(directory) }) + '\n')
NODE
fi

export STATIC_DIR PORT
run node --input-type=module <<'NODE'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
const root = resolve(process.env.STATIC_DIR)
const port = Number(process.env.PORT)
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.ico':'image/x-icon', '.wasm':'application/wasm' }
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    let target = resolve(root, `.${decodeURIComponent(url.pathname)}`)
    if (target !== root && !target.startsWith(root + sep)) { res.writeHead(403).end('Forbidden'); return }
    try { if ((await stat(target)).isDirectory()) target = resolve(target, 'index.html') }
    catch { if (!extname(target)) target = resolve(root, 'index.html') }
    const body = await readFile(target)
    res.writeHead(200, { 'content-type': mime[extname(target)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' })
    res.end(body)
  } catch { res.writeHead(404, { 'content-type':'text/plain; charset=utf-8' }).end('Not found') }
})
server.listen(port, '0.0.0.0', () => console.log(`Serving ${root} on http://0.0.0.0:${port}`))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)))
NODE
