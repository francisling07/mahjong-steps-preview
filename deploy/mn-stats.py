#!/usr/bin/env python3
"""Compute Mahjong Night 2-week pilot North Star & 6 Funnel KPIs from daily JSONL logs."""

import argparse
import collections
import datetime
import json
import pathlib
import sys


def load_events(log_dir, days=14):
    cutoff = datetime.datetime.now(datetime.timezone.utc).date() - datetime.timedelta(days=max(1, days) - 1)
    events = []
    p = pathlib.Path(log_dir)
    if not p.exists():
        return events
    for file in sorted(p.glob('mn-*.jsonl')):
        name_date = file.stem[3:]
        try:
            d = datetime.date.fromisoformat(name_date)
            if d < cutoff:
                continue
        except ValueError:
            pass
        with file.open('r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    ev = json.loads(line)
                    if isinstance(ev, dict) and 'event' in ev:
                        events.append(ev)
                except Exception:
                    continue
    return events


def compute_metrics(events):
    host_opened_anons = set()
    created_tids = set()
    created_host_anons = set()
    reused_host_anons = set()
    shared_ok_tids = set()
    guest_open_pairs = set()
    guest_anons = set()
    first_visit_guest_anons = set()
    guest_interacted_anons = set()
    guest_challenge_pairs = set()
    guest_rsvp_pairs = set()
    guest_warmup_pairs = set()
    flipped_tids = {}  # new_tid -> anon_id
    tid_guest_opens = collections.defaultdict(set)
    by_from = collections.Counter()
    by_style = collections.Counter()

    for ev in events:
        name = ev.get('event')
        anon = ev.get('anon_id') or ''
        props = ev.get('props') if isinstance(ev.get('props'), dict) else {}
        tid = props.get('tid') or ''
        style = props.get('style') or ''
        src = props.get('from') or ''

        if name == 'mn_entry_exposed' and src:
            by_from[src] += 1
        elif name == 'mn_host_opened' and anon:
            host_opened_anons.add(anon)
        elif name == 'mn_invite_created' and tid:
            created_tids.add(tid)
            if anon:
                created_host_anons.add(anon)
                if props.get('is_reuse'):
                    reused_host_anons.add(anon)
            if style:
                by_style[style] += 1
        elif name == 'mn_share_action' and tid and props.get('success'):
            shared_ok_tids.add(tid)
        elif name == 'mn_guest_opened' and tid and anon:
            guest_open_pairs.add((anon, tid))
            guest_anons.add(anon)
            tid_guest_opens[tid].add(anon)
            if props.get('is_first_visit'):
                first_visit_guest_anons.add(anon)
        elif name == 'mn_guest_rsvp' and tid and anon:
            guest_rsvp_pairs.add((anon, tid))
            guest_interacted_anons.add(anon)
        elif name == 'mn_challenge_submitted' and tid and anon and props.get('role') == 'guest':
            guest_challenge_pairs.add((anon, tid))
            guest_interacted_anons.add(anon)
        elif name == 'mn_warmup_completed' and tid and anon:
            guest_warmup_pairs.add((anon, tid))
            guest_interacted_anons.add(anon)
        elif name == 'mn_guest_flipped_host' and tid and anon:
            flipped_tids[tid] = anon

    valid_invites = len(created_tids)
    north_star_visitors = len(first_visit_guest_anons & guest_interacted_anons)
    north_star_per_100 = round((north_star_visitors / valid_invites) * 100, 1) if valid_invites else 0.0

    flipped_with_new_guest = {
        anon for new_tid, anon in flipped_tids.items() if len(tid_guest_opens.get(new_tid, set())) > 0
    }

    def pct(num, den):
        return round((num / den) * 100, 1) if den else 0.0

    return {
        'total_events': len(events),
        'valid_invites': valid_invites,
        'north_star_new_engaged_visitors': north_star_visitors,
        'north_star_per_100_invites': north_star_per_100,
        'invite_create_rate_pct': pct(len(created_host_anons), len(host_opened_anons)),
        'share_success_rate_pct': pct(len(shared_ok_tids & created_tids), valid_invites),
        'unique_guests_per_invite': round(len(guest_open_pairs) / valid_invites, 2) if valid_invites else 0.0,
        'challenge_completion_rate_pct': pct(len(guest_challenge_pairs), len(guest_open_pairs)),
        'rsvp_rate_pct': pct(len(guest_rsvp_pairs), len(guest_open_pairs)),
        'warmup_completion_rate_pct': pct(len(guest_warmup_pairs), len(guest_open_pairs)),
        'guest_to_host_viral_rate_pct': pct(len(flipped_with_new_guest), len(guest_anons)),
        'host_reuse_rate_pct': pct(len(reused_host_anons), len(created_host_anons)),
        'entries_by_from': dict(by_from),
        'invites_by_style': dict(by_style),
    }


def main():
    parser = argparse.ArgumentParser(description='Mahjong Night pilot funnel metrics reporter')
    parser.add_argument('--log-dir', default='/var/log/mahjongsteps', help='Directory containing mn-YYYY-MM-DD.jsonl')
    parser.add_argument('--days', type=int, default=14, help='Number of trailing UTC days to aggregate')
    parser.add_argument('--json', action='store_true', help='Print JSON output')
    args = parser.parse_args()

    events = load_events(args.log_dir, args.days)
    m = compute_metrics(events)
    if args.json:
        print(json.dumps(m, indent=2, ensure_ascii=False))
        return

    print(f'=== Mahjong Night Pilot Funnel (Last {args.days} days, {m["total_events"]} events) ===')
    print(f'North Star (new engaged visitors / 100 invites): {m["north_star_per_100_invites"]} ({m["north_star_new_engaged_visitors"]} / {m["valid_invites"]} invites)')
    print(f'1. Invite Create Rate:          {m["invite_create_rate_pct"]}%')
    print(f'2. Share Action Success Rate:   {m["share_success_rate_pct"]}%')
    print(f'3. Unique Guests / Invite:      {m["unique_guests_per_invite"]}')
    print(f'4. 60-Sec Challenge Rate:       {m["challenge_completion_rate_pct"]}% (RSVP: {m["rsvp_rate_pct"]}%, Warmup: {m["warmup_completion_rate_pct"]}%)')
    print(f'5. Guest -> Active Host Rate:   {m["guest_to_host_viral_rate_pct"]}%')
    print(f'6. Host Next-Week Reuse Rate:   {m["host_reuse_rate_pct"]}%')
    if m['invites_by_style']:
        print('Invites by Style:', m['invites_by_style'])
    if m['entries_by_from']:
        print('Entries by Source:', m['entries_by_from'])


if __name__ == '__main__':
    main()
