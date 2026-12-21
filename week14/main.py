"""
Week 14: Ingestion Pipeline and MongoDB Storage
Load, clean, add metadata and chunk with overlap; store documents in MongoDB.
Run: python main.py
MongoDB must be running for ingestion.
"""

import os
import re
import uuid
from pathlib import Path

from pymongo import MongoClient

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
MONGO_DATABASE = "course_rag_lab"
MONGO_COLLECTION = "course_chunks"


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


def save_chunks_to_mongodb(chunks):
    """Store chunk text and metadata in MongoDB."""
    try:
        client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
        client.admin.command("ping")
        collection = client[MONGO_DATABASE][MONGO_COLLECTION]
        collection.delete_many({})
        if chunks:
            collection.insert_many(chunks)
        client.close()
        print(f"Saved {len(chunks)} chunks in MongoDB.")
        return True
    except Exception as error:
        print("\nMongoDB connection failed.")
        print("Start MongoDB and try again.")
        print("Details:", error)
        return False


def read_chunks_from_mongodb():
    """Read chunks from MongoDB."""
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
    collection = client[MONGO_DATABASE][MONGO_COLLECTION]
    chunks = list(collection.find({}, {"_id": 0}))
    client.close()
    return chunks


def experiment_2_ingestion():
    """Run the ingestion pipeline and save chunks in MongoDB."""
    chunks = prepare_chunks(chunk_size=120, overlap=30)
    if not chunks:
        print("No course documents found. Add .txt files inside data/.")
        return
    print(f"Created {len(chunks)} chunks.")
    if save_chunks_to_mongodb(chunks):
        stored = read_chunks_from_mongodb()
        print(f"Verified {len(stored)} chunks in MongoDB ({MONGO_DATABASE}.{MONGO_COLLECTION}):")
        for item in stored:
            print(f"  [{item['source']} | chunk {item['chunk_number']}] {item['text'][:70]}...")


if __name__ == "__main__":
    experiment_2_ingestion()
