"""Read an in-memory PDF or query the private, read-only OCR pack."""
import json
import os
import re
import sqlite3
import sys
from pathlib import Path

def load():
    if sys.argv[1] == "pdf":
        import pymupdf
        with pymupdf.open(stream=sys.stdin.buffer.read(), filetype="pdf") as doc:
            if doc.needs_pass or len(doc) > 400:
                raise ValueError()
            return [dict(n=i+1, text=p.get_text()) for i,p in enumerate(doc)]
    root = Path(os.environ.get("BOOK1_DIR", Path.home() / "Downloads/StudyFold-V4/StudyFold-V4/Book1-Local"))
    data = json.load(sys.stdin.buffer)
    chapters = json.loads((root/"chapter-map.json").read_text(encoding="utf8"))
    if data["op"] == "chapters":
        return chapters
    chapter = data["chapter"]
    if chapter not in [c["id"] for c in chapters]:
        raise ValueError()
    q = data.get("q","").strip()
    if data["op"] == "lookup":
        with (root/"question_candidates.jsonl").open(encoding="utf8") as f:
            rows = [r for r in map(json.loads,f) if r["chapter"] == chapter]
        match = re.fullmatch(r"(?:answer )?(?:exercise )?(?:question |q\.?\s*)?(\d+)(?: in brief)?[.?]?",q,re.I)
        if match:
            return [r for r in rows if r["number"] == int(match[1])]
        return [r for r in rows if q.lower() in ' '.join(r["ocr_excerpt"].lower().split())][:12]
    with sqlite3.connect((root/"reference.sqlite").as_uri()+"?mode=ro",uri=True) as db:
        db.row_factory = sqlite3.Row
        if data["op"]=="cards":
            rows = db.execute("SELECT scan_page,text FROM passages WHERE chapter=? AND kind='lesson' ORDER BY scan_page",(chapter,)).fetchall()
            return [dict(rows[round(i*(len(rows)-1)/3)]) for i in range(4)] if rows else []
        stop = set("what which where why how explain define describe write about short note give list state any are is for the and has with from this that following answer does can you have into".split())
        words = list(dict.fromkeys(w for w in re.findall(r"[a-z0-9+#]{3,}",q.lower()) if w not in stop))[:12]
        if not words:
            return []
        query = " OR ".join('"'+w+'"' for w in words)
        return [dict(r) for r in db.execute("SELECT scan_page,text FROM passages WHERE passages MATCH ? AND chapter=? AND kind='lesson' ORDER BY bm25(passages) LIMIT 4",(query,chapter))]

print(json.dumps(load()))
