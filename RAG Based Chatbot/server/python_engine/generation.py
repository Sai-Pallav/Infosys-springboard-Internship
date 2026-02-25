import sys
import json
import os
from groq import Groq
from pymongo import MongoClient
from config import GROQ_API_KEY, LLM_MODEL, MONGODB_URI
from retrieval import retrieve_chunks

client = Groq(api_key=GROQ_API_KEY)

mongo_client = MongoClient(MONGODB_URI)
db = mongo_client['rag_chatbot']
collection = db['vectorStore']

base_prompt = "You are a highly efficient and professional RAG-based AI assistant. Your primary purpose is to help users analyze and understand their documents and data."

def get_all_chunks():
    return list(collection.find({}))

def generate_answer(query, history=[], model=LLM_MODEL, custom_system_prompt=None, active_documents=None):
    try:
        is_web_search = query.startswith("[WEB_SEARCH]")
        if is_web_search:
            query = query.replace("[WEB_SEARCH]", "").strip()

        print(json.dumps({"type": "status", "text": "Searching knowledge base..."}), flush=True)
        
        relevant_chunks = []
        if not is_web_search:
            relevant_chunks = retrieve_chunks(query, active_documents=active_documents)
        
        if not relevant_chunks:
            # Only sample if the query looks like a summary or overview request
            summary_keywords = ["summarize", "summary", "overview", "what is this", "about", "context"]
            is_summary_request = any(k in query.lower() for k in summary_keywords) or len(query.split()) < 3
            
            if active_documents and (is_summary_request or len(history) < 2):
                print(f"[INFO] RAG search yield 0 for '{query}'. Sampling active documents...", file=sys.stderr)
                query_filter = {"source": {"$in": active_documents}}
                query_filter = {"source": {"$in": active_documents}}
                fallback_chunks = list(collection.find(query_filter).limit(10))
                if fallback_chunks:
                    relevant_chunks = fallback_chunks
                    print(json.dumps({"type": "status", "text": "Extracting context summary..."}), flush=True)

        if not relevant_chunks:
            print("[INFO] No relevant documents found.", file=sys.stderr)
            context_text = "No relevant documents found."
            sources = []
            print(json.dumps({"type": "status", "text": "No context found, using general knowledge..."}), flush=True)
        else:
            context_text = "\n\n".join([chunk.get('text', '') for chunk in relevant_chunks])
            best_score = max([chunk.get('score', 0) for chunk in relevant_chunks])
            
            # User requirement: Don't show sources if they are not truly relevant
            if best_score < 0.35:
                sources = []
                print(f"[INFO] Hiding sources (Best score {best_score:.3f} < 0.35 - treated as fallback)", file=sys.stderr)
                print(json.dumps({"type": "status", "text": "Relevance low, checking general knowledge..."}), flush=True)
            else:
                sources = list(set([chunk.get('source', 'Unknown') for chunk in relevant_chunks]))
                print(json.dumps({"type": "status", "text": f"Found {len(sources)} relevant source(s)..."}), flush=True)
        
        
        has_real_context = len(relevant_chunks) > 0 and context_text != "No relevant documents found." and best_score >= 0.35

        # Status update: Thinking
        print(json.dumps({"type": "status", "text": "AI is thinking..."}), flush=True)

        if is_web_search:
            system_msg_content = (
                f"You are a helpful assistant performing a WEB SEARCH for the user.\n\n"
                f"The user specifically asked for web results because the database didn't have the info.\n"
                f"Acknowledge this professionally: 'Based on my search of the web for \"{query}\"...'\n\n"
                f"METADATA FORMAT (MANDATORY):\n"
                f"At the very end of your response, append:\n"
                f"__METADATA__\n"
                f"RELEVANT: true\n"
                f"FROM_DATABASE: false\n"
                f"FOLLOWUPS: [\"Suggest 3 follow-up questions\"]\n"
            )
        else:
            effective_base = custom_system_prompt if custom_system_prompt else base_prompt
            if active_documents is None or len(active_documents) == 0:
                # Mode: General Assistant
                print(json.dumps({"type": "status", "text": "Mode: General Assistant (No specific documents selected)"}), flush=True)
                system_msg_content = (
                    f"{effective_base}\n\n"
                    f"You are currently in General Knowledge mode (no specific documents selected). "
                    f"Answer based on your training data and the history provided.\n\n"
                    f"METADATA FORMAT (MANDATORY):\n"
                    f"At the very end of your response, append:\n"
                    f"__METADATA__\n"
                    f"RELEVANT: false\n"
                    f"NEEDS_FALLBACK: false\n"
                    f"FOLLOWUPS: [\"Suggest 3 follow-up questions related to this topic\"]\n"
                )
            else:
                # Mode: RAG Assistant
                if has_real_context:
                    system_msg_content = (
                        f"{effective_base}\n\n"
                        f"You are a strict RAG assistant. Use the provided <CONTEXT> from the database to answer. "
                        f"If the information is not present in the <CONTEXT>, you MUST start your response with: "
                        f"\"I couldn't find a direct answer to that in your uploaded documents, but based on general knowledge...\" "
                        f"and set NEEDS_FALLBACK: true in the metadata.\n\n"
                        f"<CONTEXT>\n{context_text}\n</CONTEXT>\n\n"
                        f"METADATA FORMAT (MANDATORY):\n"
                        f"At the very end of your response, append:\n"
                        f"__METADATA__\n"
                        f"RELEVANT: true\n"
                        f"FROM_DATABASE: true\n"
                        f"NEEDS_FALLBACK: false\n"
                        f"FOLLOWUPS: [\"3 related questions based on the context\"]\n\n"
                        f"IMPORTANT: DO NOT say 'NEEDS_FALLBACK' or 'RELEVANT' anywhere in the main response text. Only use them after the __METADATA__ marker.\n"
                    )
                else:
                    system_msg_content = (
                        f"{effective_base}\n\n"
                        f"The requested information is NOT in the provided documents. "
                        f"You MUST provide a brief, professional acknowledgment. "
                        f"MANDATORY TEXT: 'I couldn't find any direct information about \"{query}\" in your documents. However, I can provide general knowledge if you\\'d like.'\n\n"
                        f"METADATA FORMAT (MANDATORY):\n"
                        f"At the very end of your response, append:\n"
                        f"__METADATA__\n"
                        f"RELEVANT: false\n"
                        f"FROM_DATABASE: false\n"
                        f"NEEDS_FALLBACK: true\n"
                        f"FOLLOWUPS: []\n"
                    )

        system_msg = {
            "role": "system", 
            "content": system_msg_content
        }
        
        messages = [system_msg]
        
        for msg in history[-10:]: 
            role = "user" if msg.get("role") == "user" else "assistant"
            content = msg.get("content", "")
            if content:
                messages.append({"role": role, "content": content})
        
        messages.append({"role": "user", "content": query})

        max_retries = 3
        retry_delay = 2

        for attempt in range(max_retries):
            try:
                # Status update: Generating
                print(json.dumps({"type": "status", "text": "Generating response..."}), flush=True)
                completion = client.chat.completions.create(
                    messages=messages,
                    model=model,
                    stream=True
                )
                
                full_answer = ""
                streaming_active = True
                last_printed_pos = 0
                marker = "__METADATA__"

                for chunk in completion:
                    if chunk.choices[0].delta.content:
                        token = chunk.choices[0].delta.content
                        full_answer += token
                        
                        if streaming_active:
                            if marker in full_answer:
                                streaming_active = False
                                # Print everything UP TO the marker start
                                marker_pos = full_answer.find(marker)
                                to_print = full_answer[last_printed_pos:marker_pos]
                                if to_print:
                                    print(json.dumps({"type": "chunk", "text": to_print}), flush=True)
                                last_printed_pos = marker_pos
                            else:
                                # Check for accidental leakage of metadata keywords in the token
                                # If the token looks like it's starting a metadata key, we might want to delay it
                                # But a simpler way is to just strip them if they appear before the marker
                                if any(key in token for key in ["NEEDS_FALLBACK:", "RELEVANT:", "FOLLOWUPS:"]):
                                    token = "" # Silent drop of leaked keywords
                                
                                if len(full_answer) - last_printed_pos > 15:
                                    safe_pos = len(full_answer) - 15
                                    to_print = full_answer[last_printed_pos:safe_pos]
                                    if to_print:
                                        # One final check: strip leaked keywords from to_print too
                                        for key in ["NEEDS_FALLBACK:", "RELEVANT:", "FOLLOWUPS:"]:
                                            if key in to_print:
                                                to_print = to_print.split(key)[0]
                                        
                                        if to_print:
                                            print(json.dumps({"type": "chunk", "text": to_print}), flush=True)
                                    last_printed_pos = safe_pos

                # Final flush if no metadata was ever found or loop ended
                if streaming_active and last_printed_pos < len(full_answer):
                    print(json.dumps({"type": "chunk", "text": full_answer[last_printed_pos:]}), flush=True)
                
                # Improved parsing logic using new marker
                from_database = False
                source_relevant = True
                needs_fallback = False
                answer_text = full_answer
                followups = []

                if "__METADATA__" in full_answer:
                    parts = full_answer.split("__METADATA__")
                    answer_text = parts[0].strip()
                    meta_part = parts[1].strip()
                    
                    if "RELEVANT: false" in meta_part.upper():
                        source_relevant = False
                    
                    from_database = "FROM_DATABASE: TRUE" in meta_part.upper()
                    
                    needs_fallback = "NEEDS_FALLBACK: TRUE" in meta_part.upper()
                    
                    try:
                        import re
                        match = re.search(r'FOLLOWUPS:\s*(\[.*\])', meta_part)
                        if match:
                            followups = json.loads(match.group(1))
                    except: pass

                if not source_relevant:
                    followups = []
                    sources = []
                    
                return answer_text, sources, followups, from_database, needs_fallback
                
            except Exception as api_err:
                if attempt < max_retries - 1:
                    import time
                    print(f"API Error (Attempt {attempt+1}/{max_retries}): {str(api_err)}. Retrying in {retry_delay}s...", file=sys.stderr)
                    time.sleep(retry_delay)
                    retry_delay *= 2
                else:
                    raise api_err
        
    except Exception as e:
        return f"Error generating answer: {str(e)}", [], [], False, False


if __name__ == "__main__":
    try:
        input_data = sys.stdin.read()
        if not input_data:
            print(json.dumps({"error": "No input provided"}))
            sys.exit(1)
            
        data = json.loads(input_data)
        query = data.get("query")
        history = data.get("history", [])
        model = data.get("model", LLM_MODEL)
        system_prompt = data.get("system_prompt", None)
        active_documents = data.get("active_documents", None)
        answer, sources, followups, from_db, needs_fallback = generate_answer(query, history, model, system_prompt, active_documents)
        
        # Send metadata containing sources and followups
        print(json.dumps({
            "type": "metadata", 
            "answer": answer, 
            "sources": sources, 
            "followups": followups, 
            "from_database": from_db,
            "needs_fallback": needs_fallback
        }), flush=True)
        
    except Exception as e:
        error_msg = str(e)
        print(json.dumps({"type": "error", "error": error_msg}), flush=True)
        sys.exit(1)