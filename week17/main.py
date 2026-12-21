"""
Week 17: Cited RAG Endpoint (FastAPI + Grounded Generation)
Build the RAG endpoint: context construction, grounded generation and citations.
Run: python main.py
Ollama is optional; without it, the RAG endpoint returns an extractive answer.
"""

import os
import re
import uuid
from pathlib import Path

import numpy as np
import requests
from sentence_transformers import SentenceTransformer

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"

MODEL_NAME = "all-MiniLM-L6-v2"
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2")

# One model is used for creating and searching embeddings.
print("Loading sentence-transformer model...")
embedding_model = SentenceTransformer(MODEL_NAME)


def load_documents():
    """Read every .txt file in the data folder."""
    documents = []
    for file_path in DATA_DIR.glob("*.txt"):
        text = file_path.read_text(encoding="utf-8")
        documents.append({"source": file_path.name, "text": text})
    return documents


def clean_text(text):
    """Remove extra spaces and unwanted line breaks."""
    text = text.replace("\x00", " ")
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def split_into_chunks(text, chunk_size=120, overlap=30):
    """Split text into word chunks. The overlap keeps context between chunks."""
    words = text.split()
    chunks = []
    start = 0

    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])
        if chunk.strip():
            chunks.append(chunk)
        if end >= len(words):
            break
        start = end - overlap

    return chunks


def prepare_chunks(chunk_size=120, overlap=30):
    """Load, clean, add metadata and split documents into chunks."""
    all_chunks = []

    for document in load_documents():
        cleaned = clean_text(document["text"])
        pieces = split_into_chunks(cleaned, chunk_size, overlap)

        for number, piece in enumerate(pieces):
            all_chunks.append({
                "id": str(uuid.uuid4()),
                "source": document["source"],
                "chunk_number": number,
                "text": piece
            })

    return all_chunks


def retrieve_from_chunks(query, chunks, k=3):
    """Simple exact vector retrieval used for RAG."""
    texts = [item["text"] for item in chunks]
    if not texts:
        return []

    vectors = embedding_model.encode(texts, normalize_embeddings=True)
    query_vector = embedding_model.encode(
        [query], normalize_embeddings=True
    )[0]
    scores = np.dot(vectors, query_vector)
    indexes = np.argsort(scores)[::-1][:k]
    return [chunks[i] for i in indexes]


def make_context(results):
    """Build context and citation labels from retrieved chunks."""
    context_parts = []
    citations = []

    for number, item in enumerate(results, start=1):
        label = f"[{number}]"
        context_parts.append(f"{label} {item['text']}")
        citations.append({
            "citation": label,
            "source": item["source"],
            "chunk_number": item["chunk_number"]
        })

    return "\n\n".join(context_parts), citations


def generate_grounded_answer(question, context):
    """Ask a local Ollama model to answer using only the supplied context."""
    prompt = f"""
Answer the question using only the context below.
If the answer is not in the context, say:
"I could not find this information in the course material."
Do not add outside facts. Add citation labels such as [1] after claims.

CONTEXT:
{context}

QUESTION:
{question}

ANSWER:
"""
    try:
        response = requests.post(
            OLLAMA_URL,
            json={
                "model": OLLAMA_MODEL,
                "prompt": prompt,
                "stream": False
            },
            timeout=90
        )
        response.raise_for_status()
        return response.json().get("response", "").strip()
    except Exception:
        # Simple fallback: return retrieved text rather than inventing an answer.
        if not context:
            return "I could not find this information in the course material."
        return (
            "Local Ollama was not available. Here is the retrieved course "
            "material to help answer the question:\n" + context
        )


def rag_answer(question, k=3):
    """Retrieve context, generate an answer and return source citations."""
    chunks = prepare_chunks()
    results = retrieve_from_chunks(question, chunks, k=k)
    context, citations = make_context(results)

    if not results:
        return {
            "question": question,
            "answer": "No course material was found.",
            "citations": []
        }

    answer = generate_grounded_answer(question, context)
    return {
        "question": question,
        "answer": answer,
        "citations": citations
    }


def experiment_5_api():
    """Start a small FastAPI RAG endpoint."""
    try:
        import uvicorn
        from fastapi import FastAPI
        from pydantic import BaseModel
    except ImportError:
        print("Install FastAPI and Uvicorn: pip install fastapi uvicorn")
        return

    app = FastAPI(title="Course Material RAG API")

    class QuestionRequest(BaseModel):
        question: str
        k: int = 3

    @app.post("/ask")
    def ask_question(request: QuestionRequest):
        return rag_answer(request.question, k=max(1, min(request.k, 10)))

    print("\nStarting API at http://127.0.0.1:8000")
    print("Open http://127.0.0.1:8000/docs to test the endpoint.")
    uvicorn.run(app, host="127.0.0.1", port=8000)


if __name__ == "__main__":
    experiment_5_api()
