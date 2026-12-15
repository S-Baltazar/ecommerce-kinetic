import json
import math
import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

MANUALS_PATH = Path(__file__).resolve().parent.parent / "data" / "technical_manuals.json"

_RAG_STOPWORDS = {
    "el", "la", "los", "las", "un", "una", "unos", "unas", "de", "del", "en", "con",
    "sin", "por", "para", "que", "cual", "cuales", "como", "sobre", "tiene", "tienen",
    "entre", "mas", "menos", "muy", "este", "esta", "estos", "estas", "es", "son",
    "hay", "me", "te", "se", "su", "sus", "y", "o", "a", "al", "lo",
}


def _normalize(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text.lower())
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def _tokenize(text: str) -> list[str]:
    norm = _normalize(text)
    tokens = re.findall(r"[a-z0-9]+(?:\.[0-9]+)?", norm)
    return [t for t in tokens if len(t) >= 2 and t not in _RAG_STOPWORDS]


@dataclass(frozen=True)
class ManualChunk:
    manual_id: str
    title: str
    category: str
    source: str
    section: str
    content: str
    keywords: tuple[str, ...]
    tf: dict[str, float]


class TechnicalManualRAG:
    """Lightweight TF-IDF + keyword-boosted RAG retriever over hardware technical manuals."""

    def __init__(self, manuals_path: Path = MANUALS_PATH) -> None:
        self.manuals_path = manuals_path
        self.chunks: list[ManualChunk] = []
        self.idf: dict[str, float] = {}
        self._load_and_index()

    def _load_and_index(self) -> None:
        if not self.manuals_path.exists():
            return
        raw_manuals = json.loads(self.manuals_path.read_text(encoding="utf-8"))
        doc_freq: dict[str, int] = {}
        temp_chunks: list[tuple[dict, dict, list[str]]] = []

        for manual in raw_manuals:
            keywords = [_normalize(k) for k in manual.get("keywords", [])]
            for sec in manual.get("sections", []):
                full_text = f"{manual['title']} {manual['category']} {sec['section']} {' '.join(keywords)} {sec['content']}"
                tokens = _tokenize(full_text)
                if not tokens:
                    continue
                unique_tokens = set(tokens)
                for tok in unique_tokens:
                    doc_freq[tok] = doc_freq.get(tok, 0) + 1
                temp_chunks.append((manual, sec, tokens))

        total_docs = max(len(temp_chunks), 1)
        self.idf = {
            tok: math.log((1 + total_docs) / (1 + df)) + 1.0
            for tok, df in doc_freq.items()
        }

        for manual, sec, tokens in temp_chunks:
            counts: dict[str, int] = {}
            for tok in tokens:
                counts[tok] = counts.get(tok, 0) + 1
            length = float(len(tokens))
            tf = {tok: cnt / length for tok, cnt in counts.items()}
            self.chunks.append(
                ManualChunk(
                    manual_id=manual["id"],
                    title=manual["title"],
                    category=manual["category"],
                    source=manual["source"],
                    section=sec["section"],
                    content=sec["content"],
                    keywords=tuple(_normalize(k) for k in manual.get("keywords", [])),
                    tf=tf,
                )
            )

    def search(
        self,
        query: str,
        category: str | None = None,
        top_k: int = 3,
    ) -> list[dict]:
        """Retrieve the top-k most relevant manual sections for a technical query."""
        q_tokens = _tokenize(query)
        q_norm = _normalize(query)
        if not q_tokens and not category:
            return []

        q_counts: dict[str, int] = {}
        for tok in q_tokens:
            q_counts[tok] = q_counts.get(tok, 0) + 1
        q_len = float(max(len(q_tokens), 1))
        q_vec = {tok: (cnt / q_len) * self.idf.get(tok, 1.0) for tok, cnt in q_counts.items()}
        q_norm_val = math.sqrt(sum(v * v for v in q_vec.values())) or 1.0

        scored: list[tuple[float, ManualChunk]] = []
        cat_norm = _normalize(category) if category else None

        for chunk in self.chunks:
            # Cosine similarity on TF-IDF space
            dot = 0.0
            c_sq = 0.0
            for tok, tf_val in chunk.tf.items():
                w = tf_val * self.idf.get(tok, 1.0)
                c_sq += w * w
                if tok in q_vec:
                    dot += w * q_vec[tok]
            c_norm_val = math.sqrt(c_sq) or 1.0
            score = dot / (q_norm_val * c_norm_val)

            # Exact keyword / phrase boost
            kw_hits = sum(1 for kw in chunk.keywords if kw in q_norm)
            if kw_hits:
                score += 0.18 * min(kw_hits, 3)

            # Category alignment boost
            if cat_norm and _normalize(chunk.category) == cat_norm:
                score += 0.15

            if score > 0.08:
                scored.append((score, chunk))

        scored.sort(key=lambda item: item[0], reverse=True)
        results: list[dict] = []
        for score, chunk in scored[:top_k]:
            results.append(
                {
                    "manual_id": chunk.manual_id,
                    "title": chunk.title,
                    "category": chunk.category,
                    "section": chunk.section,
                    "source": chunk.source,
                    "content": chunk.content,
                    "score": round(score, 4),
                }
            )
        return results

    def list_manuals(self) -> list[dict]:
        """List unique manuals available as MCP resources."""
        seen: dict[str, dict] = {}
        for chunk in self.chunks:
            if chunk.manual_id not in seen:
                seen[chunk.manual_id] = {
                    "uri": f"manual://{chunk.manual_id}",
                    "name": chunk.title,
                    "category": chunk.category,
                    "source": chunk.source,
                }
        return list(seen.values())

    def get_manual_text(self, manual_id: str) -> str | None:
        """Return full concatenated text for a specific manual ID."""
        sections = [c for c in self.chunks if c.manual_id == manual_id]
        if not sections:
            return None
        header = f"# {sections[0].title}\nFuente: {sections[0].source}\nCategoría: {sections[0].category}\n"
        body = "\n".join(f"\n## {s.section}\n{s.content}" for s in sections)
        return header + body


@lru_cache(maxsize=1)
def get_rag_service() -> TechnicalManualRAG:
    return TechnicalManualRAG()
