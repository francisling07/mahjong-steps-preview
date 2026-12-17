#!/usr/bin/env python3
"""Mahjong Night anonymous telemetry beacon (zero external deps, zero PII).
Listens on 127.0.0.1:8787 behind Caddy `/api/mn-ev`. Writes daily JSONL logs."""

import datetime
import json
import os
import pathlib
import re
import sys
import threading
import time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = os.environ.get('MN_BEACON_HOST', '127.0.0.1')
PORT = int(os.environ.get('MN_BEACON_PORT', '8787'))
LOG_DIR = pathlib.Path(os.environ.get('MN_LOG_DIR', '/var/log/mahjongsteps'))
MAX_BODY_BYTES = 2048
RATE_LIMIT_MAX = 60
RATE_LIMIT_WINDOW_SEC = 60

ALLOWED_EVENTS = {
    'mn_entry_exposed',
    'mn_host_opened',
    'mn_invite_created',
    'mn_share_action',
    'mn_guest_opened',
    'mn_guest_rsvp',
    'mn_challenge_submitted',
    'mn_warmup_completed',
    'mn_guest_flipped_host',
}

ALLOWED_PROPS = {
    'tid', 'parent_tid', 'reuse_from_tid', 'style', 'lang',
    'from', 'cid', 'is_reuse', 'method', 'success',
    'is_first_visit', 'status', 'role', 'duration_sec',
}

SAFE_TOKEN_RE = re.compile(r'^[a-zA-Z0-9._-]{1,48}$')

_write_lock = threading.Lock()
_rate_lock = threading.Lock()
_rate_buckets = {}


def sanitize_event(payload):
    if not isinstance(payload, dict):
        return None
    event = str(payload.get('event') or '').strip()
    if event not in ALLOWED_EVENTS:
        return None
    anon_id = str(payload.get('anon_id') or '').strip()
    if not SAFE_TOKEN_RE.match(anon_id):
        return None
    raw_props = payload.get('props')
    clean_props = {}
    if isinstance(raw_props, dict):
        for k, v in raw_props.items():
            if k not in ALLOWED_PROPS:
                continue
            if isinstance(v, bool):
                clean_props[k] = v
            elif isinstance(v, (int, float)) and not isinstance(v, bool):
                iv = int(round(v))
                if 0 <= iv <= 86400:
                    clean_props[k] = iv
            elif isinstance(v, str):
                s = re.sub(r'[^a-zA-Z0-9._-]', '', v)[:32]
                if s:
                    clean_props[k] = s
    now_ms = int(time.time() * 1000)
    return {
        'ts': now_ms,
        'event': event,
        'anon_id': anon_id,
        'props': clean_props,
    }


def allow_ip(ip_key):
    now = time.monotonic()
    with _rate_lock:
        if len(_rate_buckets) > 4000:
            _rate_buckets.clear()
        q = _rate_buckets.setdefault(ip_key, deque())
        while q and now - q[0] > RATE_LIMIT_WINDOW_SEC:
            q.popleft()
        if len(q) >= RATE_LIMIT_MAX:
            return False
        q.append(now)
        return True


def append_jsonl(record, log_dir=LOG_DIR):
    day = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    log_dir.mkdir(parents=True, exist_ok=True)
    target = log_dir / f'mn-{day}.jsonl'
    line = json.dumps(record, separators=(',', ':'), ensure_ascii=True) + '\n'
    with _write_lock:
        with target.open('a', encoding='utf-8') as f:
            f.write(line)
    return target


class BeaconHandler(BaseHTTPRequestHandler):
    server_version = 'MahjongNightBeacon/1.0'

    def log_message(self, format, *args):
        return

    def _client_ip(self):
        cf_ip = self.headers.get('CF-Connecting-IP')
        if cf_ip:
            return cf_ip.strip()[:64]
        xff = self.headers.get('X-Forwarded-For')
        if xff:
            return xff.split(',')[0].strip()[:64]
        return self.client_address[0] if self.client_address else 'unknown'

    def do_GET(self):
        if self.path.rstrip('/') == '/api/mn-ev/health':
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(b'ok\n')
            return
        self.send_response(404)
        self.end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Allow', 'POST, OPTIONS')
        self.end_headers()

    def do_POST(self):
        if self.path.split('?')[0].rstrip('/') != '/api/mn-ev':
            self.send_response(404)
            self.end_headers()
            return
        if not allow_ip(self._client_ip()):
            self.send_response(429)
            self.end_headers()
            return
        try:
            length = int(self.headers.get('Content-Length') or '0')
        except ValueError:
            self.send_response(400)
            self.end_headers()
            return
        if length <= 0 or length > MAX_BODY_BYTES:
            self.send_response(413 if length > MAX_BODY_BYTES else 400)
            self.end_headers()
            return
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode('utf-8'))
        except Exception:
            self.send_response(400)
            self.end_headers()
            return
        record = sanitize_event(data)
        if not record:
            self.send_response(400)
            self.end_headers()
            return
        try:
            append_jsonl(record)
        except Exception:
            self.send_response(500)
            self.end_headers()
            return
        self.send_response(204)
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()


def main():
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((HOST, PORT), BeaconHandler)
    print(f'Mahjong Night beacon listening on http://{HOST}:{PORT}/api/mn-ev -> {LOG_DIR}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
