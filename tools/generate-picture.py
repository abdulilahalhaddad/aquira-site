#!/usr/bin/env python3
"""Draws a picture with OpenAI's image API and records how it was made.

  OPENAI_API_KEY=... uv run --with pillow python tools/generate-picture.py NAME \
      --size 2048x1536 [--ref pictures/x.webp ...] [--mask mask.png] < prompt.txt

Writes pictures/NAME.webp and pictures/NAME.json (the full prompt and settings).
Look at it, then run tools/make-pictures.py. The key is read from the
environment and never written anywhere; the site itself never calls the API.

With --ref, the reference pictures are sent along with the prompt: the way to
correct one is to send it with "Redraw this exact picture. Change only ...".
With --mask as well, only the transparent part of the mask is redrawn.
"""
import argparse, base64, json, os, sys, time, uuid, urllib.request, urllib.error, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "pictures")

def post_json(url, key, payload):
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), headers={
        "Authorization": "Bearer " + key, "Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=900))

def post_multipart(url, key, fields, files):
    boundary = uuid.uuid4().hex
    body = b""
    for k, v in fields.items():
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    for field, path in files:
        with open(path, "rb") as f:
            data = f.read()
        if not path.lower().endswith(".png"):  # the API takes PNG; masters are kept as WebP
            import io
            from PIL import Image
            buf = io.BytesIO()
            Image.open(path).save(buf, "PNG")
            data = buf.getvalue()
        body += (f'--{boundary}\r\nContent-Disposition: form-data; name="{field}"; '
                 f'filename="{os.path.basename(path)}"\r\nContent-Type: image/png\r\n\r\n').encode() + data + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(url, data=body, headers={
        "Authorization": "Bearer " + key, "Content-Type": "multipart/form-data; boundary=" + boundary})
    return json.load(urllib.request.urlopen(req, timeout=900))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("--prompt")
    ap.add_argument("--size", default="1536x1024")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--model", default="gpt-image-2.6-sunburst")
    ap.add_argument("--ref", action="append", default=[])
    ap.add_argument("--note", default="")
    ap.add_argument("--out", help="folder for the image and its record, relative to the repo (default pictures)")
    ap.add_argument("--mask", help="with --ref: a PNG the size of the reference whose transparent areas are the part to redraw")
    a = ap.parse_args()
    global OUT
    if a.out:
        OUT = os.path.join(ROOT, a.out)
    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        sys.exit("Set OPENAI_API_KEY in the environment.")
    prompt = a.prompt if a.prompt else sys.stdin.read().strip()
    os.makedirs(OUT, exist_ok=True)
    t0 = time.time()
    try:
        if a.ref:
            res = post_multipart("https://api.openai.com/v1/images/edits", key,
                {"model": a.model, "prompt": prompt, "size": a.size, "quality": a.quality, "n": "1"},
                [("image[]", p) for p in a.ref] + ([("mask", a.mask)] if a.mask else []))
        else:
            res = post_json("https://api.openai.com/v1/images/generations", key,
                {"model": a.model, "prompt": prompt, "size": a.size, "quality": a.quality,
                 "n": 1, "output_format": "png"})
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode()[:1500]}")
    raw = base64.b64decode(res["data"][0]["b64_json"])
    try:  # keep the master as lossless WebP: half the size of the PNG, identical pixels
        import io
        from PIL import Image
        Image.open(io.BytesIO(raw)).save(os.path.join(OUT, a.name + ".webp"), "WEBP", lossless=True, method=6)
    except ImportError:
        with open(os.path.join(OUT, a.name + ".png"), "wb") as f:
            f.write(raw)
    record = {
        "name": a.name, "model": a.model, "size": a.size, "quality": a.quality,
        "endpoint": "images/edits" if a.ref else "images/generations",
        "references": [os.path.relpath(p, ROOT) for p in a.ref],
        "mask": os.path.relpath(a.mask, ROOT) if a.mask else None,
        "created": datetime.datetime.now().isoformat(timespec="seconds"),
        "seconds": round(time.time() - t0, 1), "usage": res.get("usage"),
        "note": a.note, "prompt": prompt,
    }
    with open(os.path.join(OUT, a.name + ".json"), "w") as f:
        json.dump(record, f, indent=2)
    print(f"{a.name}: {a.size} {a.quality} in {record['seconds']}s  usage={res.get('usage')}")

if __name__ == "__main__":
    main()
