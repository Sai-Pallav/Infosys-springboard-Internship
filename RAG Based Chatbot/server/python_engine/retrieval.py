import numpy as np
from pymongo import MongoClient
from config import MONGODB_URI
from embeddings import get_embedding
import sys

client = MongoClient(MONGODB_URI)
db = client['rag_chatbot']
collection = db['vectorStore']

def cosine_similarity(v1, v2):
    v1 = np.array(v1)
    v2 = np.array(v2)
    norm1 = np.linalg.norm(v1)
    norm2 = np.linalg.norm(v2)
    if norm1 == 0 or norm2 == 0:
        return 0
    return np.dot(v1, v2) / (norm1 * norm2)

def retrieve_chunks(query, top_k=5, active_documents=None):
    try:
        query_embedding = get_embedding(query)
        if (isinstance(query_embedding, list) and len(query_embedding) > 0 and isinstance(query_embedding[0], list)):
            query_embedding = query_embedding[0]
        query_filter = {}
        # If specific docs picked, limit search to them
        if active_documents:
            query_filter["source"] = {"$in": active_documents}
            
        all_docs = list(collection.find(query_filter))
        if not all_docs:
            print(f"[DEBUG] No documents found for filter: {query_filter}", file=sys.stderr)
            return []

        scored_docs = []
        # Dynamic threshold: lower it for better recall
        threshold = 0.25 if len(query.split()) < 4 else 0.30

        for doc in all_docs:
            doc_emb = doc.get('embedding')
            if doc_emb and isinstance(doc_emb, list):
                score = cosine_similarity(query_embedding, doc_emb)
                if score >= threshold:
                    doc['score'] = float(score)
                    scored_docs.append(doc)
        
        scored_docs.sort(key=lambda x: x['score'], reverse=True)
        results = scored_docs[:top_k]
        
        return results

    except Exception as e:
        print(f"[ERROR] Retrieval failed: {e}", file=sys.stderr)
        return []
