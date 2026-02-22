import sys
import json
from groq import Groq
from config import GROQ_API_KEY, LLM_MODEL

client = Groq(api_key=GROQ_API_KEY)

def get_contextual_answer(prompt, model=LLM_MODEL):
    try:
        completion = client.chat.completions.create(
            messages=[{"role": "user", "content": prompt}],
            model=model,
            max_tokens=500
        )
        return completion.choices[0].message.content.strip()
    except Exception as e:
        return f"Error: {str(e)}"

if __name__ == "__main__":
    try:
        input_data = sys.stdin.read()
        if not input_data:
            print(json.dumps({"error": "No input provided"}))
            sys.exit(1)
            
        data = json.loads(input_data)
        prompt = data.get("prompt")
        model = data.get("model", LLM_MODEL)
        
        if not prompt:
            print(json.dumps({"error": "Missing prompt"}))
            sys.exit(1)
            
        answer = get_contextual_answer(prompt, model)
        print(json.dumps({"answer": answer}))
        
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)
