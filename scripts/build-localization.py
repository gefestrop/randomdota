"""Builds the compact Russian localization supplement for Dota Random.

Sources:
  * https://huggingface.co/datasets/Sqls1/dota2-data (resource/localization/abilities_russian.txt.json)
  * Valve Data Feed (item ids/keys)

Usage:
  python scripts/build-localization.py <abilities_russian.json> <items-feed.json> <output.json>
"""
import json
import re
import sys
from pathlib import Path

SRC_ABILITIES, SRC_FEED, OUT = map(Path, sys.argv[1:4])

tokens = json.loads(SRC_ABILITIES.read_text(encoding="utf-8-sig"))["lang"]["Tokens"]
feed = json.loads(SRC_FEED.read_text(encoding="utf-8"))["result"]["data"]["itemabilities"]

SERVICE = {
    "item_tier1_token",
    "item_tier2_token",
    "item_tier3_token",
    "item_tier4_token",
    "item_tier5_token",
}


def clean(value: str) -> str:
    value = re.sub(r"<br\s*/?>", "\n", value, flags=re.I)
    value = re.sub(r"<[^>]+>", "", value)
    value = value.replace("\\n", "\n").strip()
    return value


items = {}
for entry in feed:
    key = entry["name"].removeprefix("item_")
    if key.startswith("recipe_") or key.startswith("enhancement_") or entry["name"] in SERVICE:
        continue
    desc = tokens.get(f"DOTA_Tooltip_ability_item_{key}_Description")
    lore = tokens.get(f"DOTA_Tooltip_ability_item_{key}_Lore")
    notes = []
    for index in range(4):
        note = tokens.get(f"DOTA_Tooltip_ability_item_{key}_Note{index}")
        if note:
            notes.append(clean(note))
    if desc or lore or notes:
        record = {}
        if desc:
            record["d"] = clean(desc)
        if lore:
            record["l"] = clean(lore)
        if notes:
            record["n"] = notes
        items[key] = record

OUT.write_text(
    json.dumps(
        {
            "source": "Dota 2 game localization (abilities_russian), Sqls1/dota2-data mirror",
            "items": items,
        },
        ensure_ascii=False,
        separators=(",", ":"),
    ),
    encoding="utf-8",
)
print(f"Wrote {len(items)} localized item entries -> {OUT} ({OUT.stat().st_size} bytes)")
