#!/usr/bin/env bash
# Run as root on the new Ubuntu VPS. Publishes only static runtime assets.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
domain=mahjongsteps.com
revision=${1:-6e02fb9a8330fb81066b0ca01c64a4ba7413c9a9}
base=/srv/mahjongsteps
if [[ $(id -u) != 0 ]]; then
  echo '请以 root 运行。' >&2
  exit 1
fi
if systemctl is-active --quiet nginx || systemctl is-active --quiet apache2; then
  echo '检测到现有网站服务，请先检查配置，停止安装。' >&2
  exit 1
fi
if [[ -e /etc/caddy/Caddyfile && ! -f "$base/managed-by-mahjongsteps" ]]; then
  echo '检测到现有 Caddy 配置，请先检查，停止安装。' >&2
  exit 1
fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if ! command -v git >/dev/null || ! command -v python3 >/dev/null || ! command -v curl >/dev/null; then
  apt-get update
  apt-get install -y ca-certificates curl git python3 debian-keyring debian-archive-keyring apt-transport-https gnupg
fi
if ! command -v caddy >/dev/null; then
  apt-get update
  apt-get install -y ca-certificates curl debian-keyring debian-archive-keyring apt-transport-https gnupg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key -o "$work/caddy.key"
  gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg "$work/caddy.key"
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
  chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi
git init -q "$work/source"
git -C "$work/source" fetch --depth 1 https://github.com/francisling07/mahjong-steps-preview.git "$revision"
git -C "$work/source" checkout -q --detach FETCH_HEAD
test "$(git -C "$work/source" rev-parse HEAD)" = "$revision"
release="$base/releases/$revision"
mkdir -p "$base/releases"
python3 - "$work/source" "$work/site" <<'PY'
import pathlib, shutil, subprocess, sys
src, dst = map(pathlib.Path, sys.argv[1:])
files = subprocess.check_output(['git', '-C', str(src), 'ls-files', '-z']).decode().split('\0')
extensions = {'.html', '.css', '.js', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2', '.xml', '.txt'}
for name in files:
    if not name:
        continue
    p = pathlib.PurePosixPath(name)
    if any(part.startswith('.') for part in p.parts):
        continue
    if len(p.parts) > 1 and p.parts[0] not in {'course', 'playground', 'assets', 'tools', 'en', 'tw', 'guide', 'play', 'daily-mahjong-puzzle', 'hong-kong-mahjong', 'mcr-mahjong-81-fans', 'sichuan-mahjong', 'american-mahjong', 'mahjong-tiles'}:
        continue
    if p.suffix not in extensions and not (p.parts[0] == 'assets' and p.name.lower().startswith(('license', 'attribution', 'readme'))):
        continue
    source = src / name
    if source.is_symlink():
        raise SystemExit('拒绝发布符号链接: ' + name)
    target = dst / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)
assert (dst / 'index.html').is_file()
print('已准备网页文件:', sum(p.is_file() for p in dst.rglob('*')))
PY
if [[ ! -d "$release" ]]; then
  mv "$work/site" "$release"
fi
chmod -R u=rwX,go=rX "$release"
if [[ -e "$base/current" && ! -L "$base/current" ]]; then
  echo 'current 已存在且不是发布链接，停止。' >&2
  exit 1
fi
ln -s "$release" "$base/current.new"
mv -Tf "$base/current.new" "$base/current"

# Install lightweight zero-PII Mahjong Night telemetry beacon (/api/mn-ev)
install -m 755 "$work/source/deploy/mn-beacon.py" "$base/mn-beacon.py"
install -m 755 "$work/source/deploy/mn-stats.py" "$base/mn-stats.py"
mkdir -p /var/log/mahjongsteps
chmod 750 /var/log/mahjongsteps
cat > /etc/systemd/system/mahjongsteps-beacon.service <<'UNIT'
[Unit]
Description=Mahjong Steps Anonymous Funnel Beacon (/api/mn-ev)
After=network.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 /srv/mahjongsteps/mn-beacon.py
Environment=MN_BEACON_HOST=127.0.0.1
Environment=MN_BEACON_PORT=8787
Environment=MN_LOG_DIR=/var/log/mahjongsteps
Restart=always
RestartSec=2
NoNewPrivileges=yes
ProtectSystem=strict
ReadWritePaths=/var/log/mahjongsteps

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now mahjongsteps-beacon.service
systemctl restart mahjongsteps-beacon.service

if [[ -f /etc/caddy/Caddyfile ]]; then
  cp -a /etc/caddy/Caddyfile "$work/Caddyfile.previous"
fi
cat > "$work/Caddyfile" <<'CADDY'
mahjongsteps.com {
    root * /srv/mahjongsteps/current
    encode zstd gzip
    header X-Content-Type-Options nosniff
    header Referrer-Policy strict-origin-when-cross-origin
    handle /api/mn-ev {
        reverse_proxy 127.0.0.1:8787
    }
    @assets path /assets/*
    header @assets Cache-Control "public, max-age=2592000, immutable"
    @static path *.css *.js
    header @static Cache-Control "public, max-age=600, stale-while-revalidate=86400"
    @html path / *.html /sitemap.xml /robots.txt
    header @html Cache-Control "no-cache"
    @private path /.git/* /.env /qa/* /deploy/* /scripts/* /package.json /package-lock.json
    respond @private 404
    file_server
}
www.mahjongsteps.com {
    redir https://mahjongsteps.com{uri} permanent
}
CADDY
caddy validate --config "$work/Caddyfile" --adapter caddyfile
if [[ -f "$work/Caddyfile.previous" && ! -f "$base/Caddyfile.before-install" ]]; then
  cp -a "$work/Caddyfile.previous" "$base/Caddyfile.before-install"
fi
install -m 644 "$work/Caddyfile" /etc/caddy/Caddyfile
touch "$base/managed-by-mahjongsteps"
if command -v ufw >/dev/null && ufw status | head -1 | grep -q '^Status: active'; then
  ufw allow 22/tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
fi
systemctl enable --now caddy
systemctl reload caddy
systemctl --no-pager --full status caddy
echo "网站文件部署完成。请确保 $domain 和 www.$domain 均已正确解析到目标 VPS IP。"
echo '证书是否签发成功请检查：journalctl -u caddy -n 40 --no-pager'
