import sys
import json
from groq import Groq
from config import GROQ_API_KEY, LLM_MODEL
from retrieval import retrieve_chunks

client = Groq(api_key=GROQ_API_KEY)

def get_rag_contextual_answer(selected_text, query, active_docs=[], model=LLM_MODEL):
    # 1. Try to retrieve from Database (Vector Store)
    context_chunks = retrieve_chunks(query, top_k=3, active_documents=active_docs)
    
    source_label = "AI (General Knowledge)"
    context_text = ""
    
    if context_chunks:
        source_label = "Database (Local Knowledge)"
        context_text = "\n\nRelevant Database Context:\n" + "\n".join([c.get('text', '') for c in context_chunks])

    # 2. Construct RAG Prompt
    prompt = f"""
    You are a smart assistant. A user has selected the following text:
    "{selected_text}"
    
    They have a question about it:
    "{query}"
    
    {context_text}
    
    Please provide a concise and helpful answer based on the selection and any provided context.
    Mention clearly if the information comes from the 'Database' or from your 'General Knowledge' (AI).
    """

    max_retries = 3
    retry_delay = 2

    for attempt in range(max_retries):
        try:
            completion = client.chat.completions.create(
                messages=[{"role": "user", "content": prompt}],
                model=model,
                max_tokens=600
            )
            answer = completion.choices[0].message.content.strip()
            return {
                "answer": answer,
                "source": source_label
            }
        except Exception as api_err:
            if attempt < max_retries - 1:
                import time
                time.sleep(retry_delay)
                retry_delay *= 2
            else:
                return {"error": f"API Error after multiple retries: {str(api_err)}"}

if __name__ == "__main__":
    try:
        input_data = sys.stdin.read()
        if not input_data:
            print(json.dumps({"error": "No input provided"}))
            sys.exit(1)
            
        data = json.loads(input_data)
        selected_text = data.get("selectedText")
        query = data.get("query")
        active_docs = data.get("activeDocuments", [])
        model = data.get("model", LLM_MODEL)
        
        if not selected_text or not query:
            print(json.dumps({"error": "Missing required fields"}))
            sys.exit(1)
            
        result = get_rag_contextual_answer(selected_text, query, active_docs, model)
        print(json.dumps(result))
        
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)
