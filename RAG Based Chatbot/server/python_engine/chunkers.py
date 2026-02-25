def chunk_text(text, chunk_size=1000, overlap=200):
    """
    Standardizes text chunking across the RAG engine.
    Uses a character-based splitting with overlap.
    """
    if not text:
        return []
        
    chunks = []
    start = 0
    text_len = len(text)
    
    while start < text_len:
        # End of current chunk
        end = min(start + chunk_size, text_len)
        
        # If not the end of the text, try to find the last whitespace to avoid splitting words
        if end < text_len:
            last_space = text.rfind(' ', start, end)
            if last_space != -1 and last_space > start:
                end = last_space
        
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
            
        # Move start forward
        next_start = end - overlap
        if next_start <= start:
            # Fallback if overlap would cause an infinite loop or no progress
            start = end
        else:
            start = next_start
            
        if start >= text_len or end == text_len:
            break
            
    return chunks
