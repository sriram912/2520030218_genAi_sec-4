"""
Week 16: Retrieval Evaluation (Hit Rate@K and MRR)
Compare chunk sizes and k values using Hit Rate@K and MRR.
Run: python main.py
"""

import re
import uuid
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"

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


# Small example relevance set for the supplied course-material files.
# Edit these query terms and source names for your own course materials.
EVALUATION_SET = [
    {
        "query": "What is retrieval augmented generation?",
        "relevant_sources": ["rag_basics.txt"]
    },
    {
        "query": "How does TF-IDF represent documents?",
        "relevant_sources": ["information_retrieval.txt"]
    },
    {
        "query": "What is multi-head attention?",
        "relevant_sources": ["transformers.txt"]
    }
]


def retrieve_from_chunks(query, chunks, k=3):
    """Simple exact vector retrieval used for evaluation."""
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


def calculate_hit_rate_and_mrr(chunks, k=3):
    """Calculate Hit Rate@K and Mean Reciprocal Rank."""
    hit_count = 0
    reciprocal_ranks = []

    for item in EVALUATION_SET:
        results = retrieve_from_chunks(item["query"], chunks, k)
        relevant = item["relevant_sources"]

        rank_found = 0
        for rank, result in enumerate(results, start=1):
            if result["source"] in relevant:
                rank_found = rank
                break

        if rank_found:
            hit_count += 1
            reciprocal_ranks.append(1 / rank_found)
        else:
            reciprocal_ranks.append(0)

    hit_rate = hit_count / len(EVALUATION_SET)
    mrr = sum(reciprocal_ranks) / len(EVALUATION_SET)
    return hit_rate, mrr


def experiment_4_evaluate():
    """Compare chunk sizes and k values using Hit Rate and MRR."""
    print("\nChunk size and retrieval-k measurement")
    print("Chunk sizes: 80, 120, 180 words")
    print("k values: 1, 3, 5")

    for chunk_size in [80, 120, 180]:
        chunks = prepare_chunks(chunk_size=chunk_size, overlap=20)
        print(f"\nChunk size = {chunk_size}")
        for k in [1, 3, 5]:
            hit_rate, mrr = calculate_hit_rate_and_mrr(
                chunks, k=min(k, len(chunks))
            )
            print(
                f"k={k} | Hit Rate@k={hit_rate:.3f} | MRR={mrr:.3f}"
            )

    print("\nChoose the chunk size and k that give good Hit Rate and MRR.")
    print("The best values depend on your own course documents and queries.")


if __name__ == "__main__":
    experiment_4_evaluate()
