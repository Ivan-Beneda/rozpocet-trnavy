"""Reproducible, fail-closed aggregation of Trnava's open programme budget.

Requires Python 3.11+. Only pre-approved categories and integer amounts reach
the static site. Raw item labels, organisation IDs and action names never do.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import defaultdict
from datetime import date
from decimal import Decimal
from pathlib import Path
from urllib.request import urlopen


DATA_URL = "https://egov.trnava.sk/Default.aspx?NavigationState=778:0::plac1889:_144156_5_8"
SNAPSHOT = "6dc356b4a68a793167894e77b76a002a96755c9b191830a56d9652f4f487cc74"
AS_OF = "2026-12-12"
TARGET = Path(__file__).parent / "web" / "budget.json"
LIMIT = 240 * 1024 * 1024
MONEY_COLUMNS = ("Suma_schválená", "Suma_upravená", "Čerpanie_skutočnosť")
KINDS = {"Bežný rozpočet": "B", "Kapitálový rozpočet": "K", "Finančné operácie": "F"}
SUBGROUPS = set("110 120 130 210 220 230 240 290 310 320 330 340 410 430 450 510 610 620 630 640 650 710 720 810 820".split())
# A programme number may be reused with a completely different meaning.
# The same label can also change number across years. Use exact names plus
# explicit spelling corrections, never the number in isolation.
PROGRAMMES = {
    "": "none",
    "Finančné operácie výdavkové": "finance",
    "Finančné operácie": "finance",
    "Doprava": "transport",
    "Životné prostredie": "environment",
    "Odpadové hospodárstvo": "waste",
    "Bytová výstavba": "housing",
    "Interné služby mesta": "internal",
    "Verejné osvetlenie": "lighting",
    "Mestská políca": "police",
    "Mestská polícia": "police",
    "Uličný mobiliár": "furniture",
    "Verejné služby mesta": "municipal",
    "Služby": "services",
    "Propagácia mesta a spolupráca s verejnosťou": "promotion",
    "Sociálna starostlivosť": "care",
    "Sociálna starosťlivosť": "care",
    "Sociálne služby": "social",
    "Školstvo a vzdelávací systém": "schools",
    "Školstvo a vzdelávanie": "education",
    "Mládež a šport": "youth",
    "Mládež, šport a kultúra": "youthculture",
    "Kultúra": "culture",
    "Vzťahy s verejnosťou": "public",
    "Bezpečnostný servis": "safety",
    "Informačný a komunikačný systém": "information",
    "Správa majetku a právny servis": "property",
    "Ľudské zdroje": "people",
    "Správa úradu a prevádzka budov": "office",
    "Mestský grantový program": "grants",
    "Dotačný systém mesta Trnava": "subsidies",
    "Podpora malého a stredného podnikania": "enterprise",
    "Priemyselný park": "industry",
    "Administratíva": "administration",
}


def cents(value: str) -> int:
    amount = value.strip()
    if not re.fullmatch(r"-?[0-9]{1,14}(?:[.,][0-9]{1,2})?", amount):
        raise ValueError("Invalid euro amount or precision")
    amount = int(Decimal(amount.replace(",", ".")) * 100)
    if abs(amount) > 2**53 - 1:
        raise ValueError("Amount exceeds safe JavaScript integer range")
    return amount


def group(row: dict) -> tuple:
    year = row["Rok"].strip()
    if not re.fullmatch(r"20[0-9]{2}", year):
        raise ValueError("Unexpected fiscal year")
    kind = KINDS[row["Druh_rozpočtu"].strip()]
    flow = row["Príjem/Výdavok_-_skratka"].strip()
    if flow not in {"P", "V"}:
        raise ValueError("Unknown budget direction")
    subgroup = row["Číslo_podskupiny_ek._klasifikácie"].strip()
    if subgroup not in SUBGROUPS:
        raise ValueError("Unknown economic subgroup")
    functional = row["Číslo_funkčnej_klasifikácie"].strip()
    if functional and not re.fullmatch(r"(?:0[1-9]|10)(?:\.[0-9]+){1,4}", functional):
        raise ValueError("Unknown function")
    if bool(functional) != (flow == "V"):
        raise ValueError("Expected functions on expenditure records only")
    return int(year), flow, kind, functional[:2], subgroup, PROGRAMMES[row["Program"].strip()]


def summarise(records: list[dict]) -> list[list]:
    if not isinstance(records, list) or not records:
        raise ValueError("Expected a non-empty JSON list")
    ids: set[str] = set()
    seen_orgs: set[str] = set()
    groups = defaultdict(lambda: [0, 0, 0, 0])
    absolute = [0, 0, 0]
    for index, row in enumerate(records, start=1):
        try:
            identifier = row["ID_položky_rozpočtu"].strip()
            if not identifier or identifier in ids:
                raise ValueError("Missing or repeated identifier")
            ids.add(identifier)
            seen_orgs.add(row["ID_Organizácie"].strip())
            if len(seen_orgs) != 1 or "" in seen_orgs:
                raise ValueError("The scope of the source changed")
            bucket = groups[group(row)]
            for i, key in enumerate(MONEY_COLUMNS):
                amount = cents(row[key])
                absolute[i] += abs(amount)
                bucket[i] += amount
            bucket[3] += 1
        except (KeyError, ValueError, TypeError, AttributeError) as err:
            # Do not log free text from the source.
            raise ValueError(f"Unrecognised record {index}. Check the source mapping.") from err
    if max(absolute) > 2**52 - 1:
        raise ValueError("Combined amounts exceed safe subtraction bounds")
    return [[*key, *groups[key]] for key in sorted(groups)]


def build(raw: bytes, downloaded: str) -> bytes:
    stamp = date.fromisoformat(downloaded)
    records = json.loads(raw.decode("utf-8-sig"))
    grouped = summarise(records)
    result = {
        "source": DATA_URL,
        "asOf": stamp.isoformat(),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "records": len(records),
        "rows": grouped,
    }
    encoded = json.dumps(result, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return (encoded + "\n").encode()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--source", type=Path, help="Local copy of the source JSON")
    source.add_argument("--download", action="store_true", help="Read the municipal feed once, in memory")
    parser.add_argument("--as-of", help="Retrieval date (YYYY-MM-DD) for a new snapshot")
    parser.add_argument("--output", type=Path, default=TARGET)
    parser.add_argument("--check", action="store_true", help="Fail if the aggregate differs")
    args = parser.parse_args()
    if args.source and args.source.resolve() == args.output.resolve():
        parser.error("Choose an output different from the source")
    with (args.source.open("rb") if args.source else urlopen(DATA_URL, timeout=160)) as stream:
        raw = stream.read(LIMIT + 1)
    if len(raw) > LIMIT:
        parser.error("Source exceeds the download limit")
    digest = hashlib.sha256(raw).hexdigest()
    if digest != SNAPSHOT and not args.as_of:
        parser.error("The daily feed changed. Review it and give --as-of YYYY-MM-DD for a new snapshot.")
    encoded = build(raw, args.as_of or AS_OF)
    prior = args.output.read_bytes() if args.output.exists() else None
    if args.check and prior != encoded:
        sys.exit("Aggregate differs")
    if prior != encoded:
        args.output.parent.mkdir(exist_ok=True, parents=True)
        args.output.write_bytes(encoded)
    if args.output.read_bytes() != encoded:
        sys.exit("Output verification failed")
    out = json.loads(encoded)
    print(out["records"], "source rows,", len(out["rows"]), "groups,", len(encoded), "bytes")
    print("Source SHA-256", digest)


if __name__ == "__main__":
    main()
