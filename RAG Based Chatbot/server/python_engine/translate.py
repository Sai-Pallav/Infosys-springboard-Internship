import sys
import json
import os
from groq import Groq
from config import GROQ_API_KEY, LLM_MODEL

client = Groq(api_key=GROQ_API_KEY)

def translate_text(text, target_language):
    system_prompt = f"You are a professional translator. Translate the following text into {target_language}. Maintain the original markdown formatting, code blocks, and tone. Output ONLY the translated text, nothing else."
    
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": text}
    ]

    max_retries = 3
    retry_delay = 2

    for attempt in range(max_retries):
        try:
            completion = client.chat.completions.create(
                messages=messages,
                model=LLM_MODEL,
            )
            return completion.choices[0].message.content.strip()
        except Exception as api_err:
            if attempt < max_retries - 1:
                import time
                time.sleep(retry_delay)
                retry_delay *= 2
            else:
                return f"Translation Error: {str(api_err)}"

if __name__ == "__main__":
    try:
        input_data = sys.stdin.read()
        if not input_data:
            print(json.dumps({"error": "No input provided"}))
            sys.exit(1)
            
        data = json.loads(input_data)
        text = data.get("text")
        language = data.get("language")
        
        if not text or not language:
            print(json.dumps({"error": "Missing text or language"}))
            sys.exit(1)
            
        translated = translate_text(text, language)
        print(json.dumps({"translatedText": translated}))
        
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)
