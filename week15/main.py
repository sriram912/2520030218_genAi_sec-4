"""
Week 15: Chroma Indexing and HNSW Recall vs Latency
Index embeddings in Chroma and measure HNSW recall against latency.
Run: python main.py
"""

import re
import time
import uuid
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer
import chromadb

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"
CHROMA_DIR = BASE_DIR / "chroma_db"

MODEL_NAME = "all-MiniLM-L6-v2"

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


def create_chroma_collection(chunks, collection_name="course_material"):
    """Create a persistent Chroma collection and add document embeddings."""
    client = chromadb.PersistentClient(path=str(CHROMA_DIR))

    # Delete the old collection so the experiment starts cleanly.
    try:
        client.delete_collection(collection_name)
    except Exception:
        pass

    collection = client.create_collection(
        name=collection_name,
        metadata={"hnsw:space": "cosine"}
    )

    if chunks:
        texts = [item["text"] for item in chunks]
        vectors = embedding_model.encode(
            texts, normalize_embeddings=True
        ).tolist()

        collection.add(
            ids=[item["id"] for item in chunks],
            documents=texts,
            embeddings=vectors,
            metadatas=[
                {
                    "source": item["source"],
                    "chunk_number": int(item["chunk_number"])
                }
                for item in chunks
            ]
        )

    return collection


def experiment_3_hnsw():
    """Compare Chroma HNSW results with exact cosine-similarity results."""
    chunks = prepare_chunks()
    if len(chunks) < 2:
        print("Add more course material before running this experiment.")
        return

    collection = create_chroma_collection(chunks)
    query = input("Enter a query for HNSW testing: ").strip()
    if not query:
        print("Please enter a query.")
        return

    vectors = embedding_model.encode(
        [item["text"] for item in chunks],
        normalize_embeddings=True
    )
    query_vector = embedding_model.encode(
        [query], normalize_embeddings=True
    )[0]

    k = min(3, len(chunks))

    start = time.perf_counter()
    exact_scores = np.dot(vectors, query_vector)
    exact_ids = [chunks[i]["id"] for i in np.argsort(exact_scores)[::-1][:k]]
    exact_time = (time.perf_counter() - start) * 1000

    start = time.perf_counter()
    result = collection.query(
        query_embeddings=[query_vector.tolist()],
        n_results=k
    )
    chroma_time = (time.perf_counter() - start) * 1000
    approximate_ids = result["ids"][0]

    recall = len(set(exact_ids) & set(approximate_ids)) / k

    print(f"\nExact search time: {exact_time:.3f} ms")
    print(f"Chroma search time: {chroma_time:.3f} ms")
    print(f"Recall@{k}: {recall:.3f}")
    print("Note: on a small dataset, exact and HNSW results may be identical.")


if __name__ == "__main__":
    experiment_3_hnsw()
