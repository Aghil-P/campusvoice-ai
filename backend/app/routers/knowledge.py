from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import current_teacher, require_admin
from ..database import get_db
from ..models import KnowledgeDocument
from ..services import kb_answer, rag

router = APIRouter(prefix="/knowledge", tags=["knowledge"], dependencies=[Depends(current_teacher)])

ALLOWED = {".pdf", ".txt", ".md"}


class SearchIn(BaseModel):
    query: str


def _doc_out(d: KnowledgeDocument) -> dict:
    return {"id": d.id, "filename": d.filename, "chunk_count": d.chunk_count, "uploaded_at": d.uploaded_at.isoformat()}


@router.get("")
def list_documents(db: Session = Depends(get_db)):
    return [_doc_out(d) for d in db.scalars(select(KnowledgeDocument).order_by(KnowledgeDocument.uploaded_at.desc()))]


@router.post("", dependencies=[Depends(require_admin)])
def upload_document(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if Path(file.filename).suffix.lower() not in ALLOWED:
        raise HTTPException(400, "Only PDF, TXT and MD files are supported")
    text = rag.extract_text(file.filename, file.file.read())
    if not text.strip():
        raise HTTPException(400, "No text could be extracted from this file")
    doc = KnowledgeDocument(filename=file.filename)
    db.add(doc)
    db.flush()
    doc.chunk_count = rag.add_document(doc.id, doc.filename, text)
    db.commit()
    db.refresh(doc)
    return _doc_out(doc)


@router.delete("/{doc_id}", dependencies=[Depends(require_admin)])
def delete_document(doc_id: int, db: Session = Depends(get_db)):
    doc = db.get(KnowledgeDocument, doc_id)
    if not doc:
        raise HTTPException(404, "Document not found")
    rag.delete_document(doc.id)
    db.delete(doc)
    db.commit()
    return {"ok": True}


@router.post("/search")
def search(body: SearchIn):
    """Try a question: a short answer (only if a passage clears the confidence threshold) plus its sources."""
    return kb_answer.answer_question(body.query)
