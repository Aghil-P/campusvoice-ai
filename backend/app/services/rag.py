"""Knowledge base: extract text from documents, embed with Sentence Transformers, store/search in ChromaDB."""

from functools import lru_cache
from pathlib import Path

import chromadb
import pymupdf
from sentence_transformers import SentenceTransformer

from ..config import settings

COLLECTION = "college_knowledge"


@lru_cache
def _model() -> SentenceTransformer:
    return SentenceTransformer(settings.embedding_model)


@lru_cache
def _collection():
    client = chromadb.PersistentClient(path=settings.chroma_dir)
    return client.get_or_create_collection(COLLECTION, metadata={"hnsw:space": "cosine"})


def warm_up() -> None:
    _model().encode(["warm up"])
    _collection()


def extract_text(filename: str, data: bytes) -> str:
    if Path(filename).suffix.lower() == ".pdf":
        with pymupdf.open(stream=data, filetype="pdf") as doc:
            return "\n".join(page.get_text() for page in doc)
    return data.decode("utf-8", errors="ignore")


def _tail(text: str, n: int) -> str:
    """Last ~n characters of text, starting at a word boundary."""
    tail = text[-n:]
    space = tail.find(" ")
    return tail[space + 1:] if space != -1 and len(text) > n else tail


def chunk_text(text: str, size: int = 800, overlap: int = 150) -> list[str]:
    """Paragraph-aware fixed-size chunks with a small overlap."""
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    chunks, current = [], ""
    for p in paragraphs:
        if len(current) + len(p) + 1 <= size:
            current = f"{current}\n{p}".strip()
            continue
        if current:
            chunks.append(current)
        # very long paragraphs get split hard
        while len(p) > size:
            chunks.append(p[:size])
            p = p[size - overlap:]
        current = (_tail(chunks[-1], overlap) + "\n" + p) if chunks else p
    if current:
        chunks.append(current)
    return chunks


def add_document(doc_id: int, filename: str, text: str) -> int:
    chunks = chunk_text(text)
    if not chunks:
        return 0
    embeddings = _model().encode(chunks).tolist()
    _collection().add(
        ids=[f"{doc_id}-{i}" for i in range(len(chunks))],
        documents=chunks,
        embeddings=embeddings,
        metadatas=[{"doc_id": doc_id, "filename": filename} for _ in chunks],
    )
    return len(chunks)


def delete_document(doc_id: int) -> None:
    _collection().delete(where={"doc_id": doc_id})


def search(query: str, k: int = 4) -> list[dict]:
    col = _collection()
    if col.count() == 0:
        return []
    res = col.query(query_embeddings=_model().encode([query]).tolist(), n_results=min(k, col.count()))
    return [
        {"text": doc, "source": meta["filename"], "score": round(1 - dist, 3)}
        for doc, meta, dist in zip(res["documents"][0], res["metadatas"][0], res["distances"][0])
    ]
