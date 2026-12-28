"""Optional independent check of 90 whole-euro figures, with pypdf and Node.

Pass the original local PDF or explicitly request a one-off public download.
No PDF, raw item descriptions or external credentials are saved by this script.
"""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from subprocess import run
from urllib.request import urlopen


def article_numbers(lines, expected):
    target = r"\s+".join(
        re.escape(f"{value:,}".replace(",", " ")).replace(r"\ ", r"\s+") for value in expected
    )
    return re.search(r"(?<!\d)" + target + r"\s+\d{1,3}\s*$", lines) is not None


def main():
    parser = ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--source", type=Path)
    source.add_argument("--download", action="store_true")
    args = parser.parse_args()
    from pypdf import PdfReader

    root = Path(__file__).resolve().parents[1]
    result = run(
        ["node", "--input-type=module", "-e",
         "import {reportSha,programmes} from './web/programmes.js';"
         "console.log(JSON.stringify({reportSha,programmes}));"],
        cwd=root, check=True, capture_output=True, encoding="utf-8"
    )
    refs = json.loads(result.stdout)
    expected_pages = [90, 113, 132, 138, 161, 166, 184, 197, 215, 234]
    if [r[1] for r in refs["programmes"]] != expected_pages:
        raise ValueError("Check page references")
    address = "https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf"
    with (args.source.open("rb") if args.source else urlopen(address, timeout=30)) as f:
        pdf = f.read(12_000_001)
    digest = sha256(pdf).hexdigest()
    if digest != refs["reportSha"]:
        raise ValueError("Document changed. Review the published version before comparing it.")
    reader = PdfReader(BytesIO(pdf))
    if len(reader.pages) != 244:
        raise ValueError("Check report pagination")
    for number, (key, page, total, operating, capital) in enumerate(refs["programmes"], 1):
        content = reader.pages[page - 1].extract_text(extraction_mode="layout")
        lines = [" ".join(x.split()) for x in content.splitlines() if x.strip()]
        idx = next(i for i, line in enumerate(lines) if "Schválený" in line and "Upravený" in line)
        op = next(i for i in range(idx + 1, idx + 4) if lines[i].startswith("600 "))
        heading = " ".join(lines[idx + 1:op])
        if not re.match(rf"(?:Program )?{number}\s", heading) or not lines[op + 1].startswith("700 "):
            raise ValueError(f"Check headings on page {page}")
        for text, values in ((heading, total), (lines[op], operating), (lines[op + 1], capital)):
            if not article_numbers(text, values):
                raise ValueError(f"Check {key}, page {page}")
    print("90 figures matched on 10 pages. Report SHA-256", digest)


if __name__ == "__main__":
    main()
