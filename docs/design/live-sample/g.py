import json,os,urllib.request,urllib.error
B='https://generativelanguage.googleapis.com/v1beta/'
def call(path,body=None,t=280):
    r=urllib.request.Request(B+path,data=None if body is None else json.dumps(body).encode(),headers={'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY2']})
    try:
        with urllib.request.urlopen(r,timeout=t) as x: return 200,json.load(x)
    except urllib.error.HTTPError as e: return e.code,e.read().decode()[:900]
