# px.py : small PixelLab MCP client (the key is added by the network proxy) - call a tool, wait for a job
import json,re,subprocess,time,base64,os,tempfile
def call(name,args):
    f=tempfile.NamedTemporaryFile("w",suffix=".json",delete=False);json.dump({"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":name,"arguments":args}},f);f.close()
    raw=subprocess.run(["curl","-sS","-m","180","https://api.pixellab.ai/mcp","-H","Content-Type: application/json","-H","Accept: application/json, text/event-stream","-d","@"+f.name],capture_output=True,text=True).stdout
    os.unlink(f.name);d=json.loads(re.search(r'\{.*\}',raw,re.S).group(0));return d.get("result",{}).get("content",[]),d
def text(c):return " ".join(x.get("text","") for x in c)
def jobid(t):m=re.search(r'job[_ ]id[s]?\W+([0-9a-f-]{36})',t,re.I) or re.search(r'([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})',t);return m and m.group(1)
def durl(p):return "data:image/png;base64,"+base64.b64encode(open(p,"rb").read()).decode()
def skeleton(path):
    c,_=call("estimate_skeleton",{"image":durl(path)});j=jobid(text(c))
    if not j:raise RuntimeError("no job: "+text(c)[:300])
    for i in range(40):
        time.sleep(6);c,d=call("estimate_skeleton",{"job_id":j});t=text(c)
        m=re.search(r'\[\s*\{.*\}\s*\]',t,re.S)
        if m:
            try:return json.loads(m.group(0))
            except Exception:pass
        for x in c:
            if x.get("type")=="text":
                try:
                    o=json.loads(x["text"]);k=o.get("keypoints") if isinstance(o,dict) else None
                    if k:return k
                except Exception:pass
    raise RuntimeError("skeleton timeout "+t[:300])
def images(job,out,n_expect=None,tries=80):
    # (a finished job lists its frame count; only the first few frames come inline, so every frame is downloaded)
    for i in range(tries):
        time.sleep(15);c,_=call("get_image",{"job_id":job});t=text(c)
        if re.search(r'status:\s*completed',t):
            n=int(re.search(r'frames:\s*(\d+)',t).group(1)) if re.search(r'frames:\s*(\d+)',t) else sum(1 for x in c if x.get("type")=="image")
            for k in range(n):subprocess.run(["curl","-sS","-m","60","-o",f"{out}-{k}.png",f"https://api.pixellab.ai/mcp/images/{job}/download?index={k}"])
            return n
        if re.search(r'status:\s*failed',t):raise RuntimeError(t[:300])
    raise RuntimeError("timeout")
