# Executive RAG API Documentation

Base URL: `https://<your-render-app>.onrender.com`

## 1. Health Check
Use this to verify the server is running and the database is connected.

- **Endpoint**: `GET /health`
- **Response**:
  ```json
  {
    "status": "UP",
    "mongo": "connected",
    "timestamp": "2024-02-09T12:00:00.000Z"
  }
  ```

## 2. Chat (RAG) - SSE Stream
Send a user query to get an answer based on the knowledge base in real-time.

- **Endpoint**: `POST /api/chat`
- **Headers**:
  - `Content-Type`: `application/json`
  - `Accept`: `text/event-stream`
- **Body**:
  ```json
  {
    "query": "What is the capital of France?",
    "sessionId": "sess_12345",
    "model": "llama-3.1-8b-instant",
    "systemPrompt": "Optional custom prompt...",
    "activeDocuments": [],
    "quotedContext": "Optional context from previous response..."
  }
  ```
- **Response Format (Server-Sent Events)**:
  The response is a series of `data:` blocks.
  
  **1. Chunk Block (Multiple)**:
  ```json
  data: {"type": "chunk", "text": "The capital "}
  ```
  
  **2. Metadata Block (Final)**:
  ```json
  data: {"type": "metadata", "sources": ["docs.pdf"], "followups": ["Tell me about Paris"], "needsFallback": false}
  ```

## 3. Translation
Translate a specific text block into a target language.

- **Endpoint**: `POST /api/translate`
- **Body**:
  ```json
  {
    "text": "Hello world",
    "language": "French"
  }
  ```
- **Response**: `{"translatedText": "Bonjour le monde"}`

## 4. Selection Context Search
Perform a RAG search based on a user selection and a follow-up query.

- **Endpoint**: `POST /api/context-search`
- **Body**:
  ```json
  {
    "selectedText": "Quantum computing uses qubits...",
    "query": "How are these different from bits?",
    "model": "llama-3.1-8b-instant",
    "activeDocuments": ["tech_overview.pdf"]
  }
  ```
- **Response**: `{"answer": "..."}`

## 5. Persistence Endpoints
Used to save feedback or translations for specific messages.

- **POST /api/sessions/:id/message/feedback**: `{ "messageContent": "...", "feedback": true }`
- **POST /api/sessions/:id/message/translation**: `{ "content": "...", "translation": "..." }`

  **3. Error Block**:
  ```json
  data: {"type": "error", "error": "Quota exceeded"}
  ```

### Fallback Behavior
The system automatically detects when information is missing from the database (best relevance score < 0.35). In such cases:
1. The metadata field `needsFallback` is set to `true`.
2. The UI displays **"DIDN'T FIND ANY INFORMATION."** and offers options for **"Ask AI"** (general knowledge) or **"Search in Web"**.
3. If the external AI service is completely unavailable, the system switches to **Database-Only Mode** to provide raw document matches.
