import os
import json
import re
import asyncio
from typing import AsyncGenerator, Optional, List, Tuple, Dict
import google.generativeai as genai
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np
import io
import colorsys

from models.schemas import ChatMessage, RingConfig

# ── CLIP loader ───────────────────────────────────────────────────────────────
_CLIP_READY   = False
_clip_model   = None
_clip_proc    = None

def _load_clip() -> bool:
    global _CLIP_READY, _clip_model, _clip_proc
    if _CLIP_READY:
        return True
    try:
        from transformers import CLIPProcessor, CLIPModel
        import torch
        print("🔄 Loading CLIP model (first run ~30s)…")
        _clip_model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")
        _clip_proc  = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
        _clip_model.eval()
        _CLIP_READY = True
        print("✓ CLIP ready — high-accuracy analysis enabled")
        return True
    except Exception as e:
        print(f"⚠ CLIP unavailable ({e}). Using CV fallback.")
        return False

def _clip_score(image: Image.Image, labels: List[str]) -> Tuple[str, float]:
    import torch
    inp = _clip_proc(text=labels, images=image, return_tensors="pt", padding=True)
    with torch.no_grad():
        out   = _clip_model(**inp)
        probs = out.logits_per_image[0].softmax(dim=0).cpu().numpy()
    best = int(np.argmax(probs))
    return labels[best], float(probs[best])

# ── CLIP classifiers ─────────────────────────────────────────────────────────
# KEY FIX: Diamond labels are now very specific. The old "plain band" label
# was accidentally matching bright white diamonds because CLIP saw
# "white/bright = no color = plain band". Now we explicitly describe diamonds
# as sparkling brilliant stones, and "no gemstone" describes a plain band only.

def _clip_metal(img):
    labels = [
        "jewelry ring with a completely warm yellow 18k gold metal band",
        "jewelry ring with a pinkish rose gold metal band made of copper alloy",
        "jewelry ring with a cool plain white silver metal band 925 sterling",
        "jewelry ring with a brilliant bright white platinum metal band heavily polished",
        "jewelry ring with a dark black ruthenium oxidized metal band",
    ]
    lmap = {
        "jewelry ring with a completely warm yellow 18k gold metal band":                  "gold",
        "jewelry ring with a pinkish rose gold metal band made of copper alloy":                    "rose-gold",
        "jewelry ring with a cool plain white silver metal band 925 sterling":                 "silver",
        "jewelry ring with a brilliant bright white platinum metal band heavily polished":"platinum",
        "jewelry ring with a dark black ruthenium oxidized metal band":         "blackened",
    }
    l, c = _clip_score(img, labels)
    return lmap[l], f"CLIP metal: {lmap[l]} (conf {c:.0%})", c

def _clip_gem(img):
    # Diamonds are separated into their own distinct labels.
    # "No gemstone" is described very specifically as a plain flat band.
    labels = [
        "engagement ring featuring a highly refractive clear sparkling diamond center stone",
        "ring featuring a deep blood red vivid ruby gemstone center stone",
        "ring featuring a rich deep green vivid emerald gemstone center stone",
        "ring featuring a dark royal blue velvet sapphire gemstone center stone",
        "ring featuring a transparent purple violet amethyst gemstone center stone",
        "ring featuring a bright yellow orange imperial topaz gemstone center stone",
        "ring featuring a soft pastel pink peach morganite gemstone center stone",
        "plain solid metal wedding band ring with absolutely no stone and no setting",
    ]
    lmap = {
        "engagement ring featuring a highly refractive clear sparkling diamond center stone": "diamond",
        "ring featuring a deep blood red vivid ruby gemstone center stone":                       "ruby",
        "ring featuring a rich deep green vivid emerald gemstone center stone":                          "emerald",
        "ring featuring a dark royal blue velvet sapphire gemstone center stone":                          "sapphire",
        "ring featuring a transparent purple violet amethyst gemstone center stone":                             "amethyst",
        "ring featuring a bright yellow orange imperial topaz gemstone center stone":                         "topaz",
        "ring featuring a soft pastel pink peach morganite gemstone center stone":                              "morganite",
        "plain solid metal wedding band ring with absolutely no stone and no setting":"none",
    }
    l, c = _clip_score(img, labels)
    return lmap[l], f"CLIP gem: {lmap[l]} (conf {c:.0%})", c

def _clip_shape(img):
    labels = [
        "ring with a perfectly round circular cut gemstone",
        "ring with a square princess cut gemstone",
        "ring with a long rectangular emerald step cut gemstone",
        "ring with a long pointed marquise cut gemstone",
        "ring with an oval elongated cut gemstone",
        "ring with a teardrop pear cut gemstone",
        "ring with a soft rounded cushion cut gemstone",
    ]
    lmap = {
        "ring with a perfectly round circular cut gemstone":      "round",
        "ring with a square princess cut gemstone":               "princess",
        "ring with a long rectangular emerald step cut gemstone": "emerald-cut",
        "ring with a long pointed marquise cut gemstone":         "marquise",
        "ring with an oval elongated cut gemstone":               "oval",
        "ring with a teardrop pear cut gemstone":                 "pear",
        "ring with a soft rounded cushion cut gemstone":          "cushion",
    }
    l, c = _clip_score(img, labels)
    return lmap[l], f"CLIP shape: {lmap[l]} (conf {c:.0%})", c

def _clip_style(img):
    labels = [
        "solitaire engagement ring with single diamond raised up on metal prongs",
        "halo ring with small diamonds surrounding and encircling the center stone",
        "eternity band ring with diamonds going completely all the way around",
        "cluster ring with many small diamonds grouped closely together",
        "split shank ring where the metal band splits into two strands before stone",
        "pave ring with tiny diamonds set flush into the band surface",
    ]
    lmap = {
        "solitaire engagement ring with single diamond raised up on metal prongs":      "solitaire",
        "halo ring with small diamonds surrounding and encircling the center stone":     "halo",
        "eternity band ring with diamonds going completely all the way around":          "eternity",
        "cluster ring with many small diamonds grouped closely together":                "cluster",
        "split shank ring where the metal band splits into two strands before stone":    "split",
        "pave ring with tiny diamonds set flush into the band surface":                  "pave",
    }
    l, c = _clip_score(img, labels)
    return lmap[l], f"CLIP style: {lmap[l]} (conf {c:.0%})", c

def _clip_size(img):
    labels = [
        "ring with a tiny barely visible small gemstone",
        "ring with a small modest sized gemstone",
        "ring with a medium standard sized gemstone",
        "ring with a large prominent impressive gemstone",
        "ring with a huge enormous statement gemstone dominating the ring",
    ]
    lmap = {
        "ring with a tiny barely visible small gemstone":          0.35,
        "ring with a small modest sized gemstone":                 0.65,
        "ring with a medium standard sized gemstone":              1.00,
        "ring with a large prominent impressive gemstone":         1.50,
        "ring with a huge enormous statement gemstone dominating the ring": 2.0,
    }
    l, c = _clip_score(img, labels)
    return lmap[l], f"CLIP size: {lmap[l]:.1f}× (conf {c:.0%})", c

def _clip_band(img):
    labels = [
        "ring with a very thin delicate narrow band",
        "ring with a slim slightly narrow band",
        "ring with a medium standard width band",
        "ring with a wide thick prominent band",
    ]
    lmap = {
        "ring with a very thin delicate narrow band":  0.07,
        "ring with a slim slightly narrow band":       0.11,
        "ring with a medium standard width band":      0.15,
        "ring with a wide thick prominent band":       0.22,
    }
    l, c = _clip_score(img, labels)
    return lmap[l], f"CLIP band: {lmap[l]:.2f} (conf {c:.0%})", c

def _clip_profile(img):
    labels = [
        "ring with a completely flat band cross section",
        "ring with a slightly rounded band",
        "ring with a fully rounded domed band",
        "ring with a high dome very curved band",
        "ring with a sharp knife edge ridge band",
    ]
    lmap = {
        "ring with a completely flat band cross section": "flat",
        "ring with a slightly rounded band":              "semi-flat",
        "ring with a fully rounded domed band":           "round",
        "ring with a high dome very curved band":         "high-dome",
        "ring with a sharp knife edge ridge band":        "knife-edge",
    }
    l, c = _clip_score(img, labels)
    return lmap[l], f"CLIP profile: {lmap[l]} (conf {c:.0%})", c

def _analyze_clip(image_bytes: bytes) -> dict:
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((224,224), Image.LANCZOS)
    # Enhance contrast and sharpness strongly to help CLIP read fine jewelry details
    img = ImageEnhance.Contrast(img).enhance(1.30)
    img = ImageEnhance.Sharpness(img).enhance(1.50)

    metal,   md, mc = _clip_metal(img)
    gem,     gd, gc = _clip_gem(img)
    shape,   sd, sc = _clip_shape(img)
    style,   td, tc = _clip_style(img)
    size,    szd,szc= _clip_size(img)
    band_w,  bd, bc = _clip_band(img)
    profile, pd, pc = _clip_profile(img)

    def tag(c): return "✓ High" if c > 0.55 else ("~ Med" if c > 0.32 else "? Low")

    return {
        "suggested_config": RingConfig(
            style=style, metal=metal, gem=gem, gemShape=shape,
            gemSize=round(size,2), bandWidth=round(band_w,2), bandProfile=profile,
        ),
        "detected_components": [
            f"Metal:   {md} [{tag(mc)}]",
            f"Gem:     {gd} [{tag(gc)}]",
            f"Shape:   {sd} [{tag(sc)}]",
            f"Style:   {td} [{tag(tc)}]",
            f"Size:    {szd} [{tag(szc)}]",
            f"Band:    {bd} [{tag(bc)}]",
            f"Profile: {pd} [{tag(pc)}]",
        ],
    }


# ── CV fallback (no torch) ────────────────────────────────────────────────────

def _rbg(arr): 
    r,g,b=arr[:,0],arr[:,1],arr[:,2]
    mask=~((r>225)&(g>225)&(b>225))&~((r<20)&(g<20)&(b<20))
    return arr[mask] if mask.sum()>50 else arr

def _km(px,k=10,it=7):
    if len(px)<k: return px.astype(float)
    idx=np.random.choice(len(px),min(2000,len(px)),replace=False)
    pts=px[idx].astype(float)
    cen=pts[np.linspace(0,len(pts)-1,k,dtype=int)].copy()
    cnt=np.zeros(k)
    for _ in range(it):
        d=pts[:,None,:]-cen[None,:,:]
        lb=np.argmin(np.sum(d**2,axis=2),axis=1)
        nc=np.zeros_like(cen); cnt=np.zeros(k)
        for j in range(k):
            m=lb==j
            if m.sum(): nc[j]=pts[m].mean(0); cnt[j]=m.sum()
        cen=nc
    return cen[np.argsort(-cnt)]

def _hsv(c): return colorsys.rgb_to_hsv(*(c/255))

def _zone(a,z):
    H,W=a.shape[:2]
    if z=="gem": return a[:int(H*.35),int(W*.25):int(W*.75)]
    if z=="band":
        L=a[int(H*.4):int(H*.85),:int(W*.30)]
        R=a[int(H*.4):int(H*.85),int(W*.70):]
        return np.vstack([L.reshape(-1,3),R.reshape(-1,3)])
    return a

def _cv_metal(arr):
    px=_zone(arr,"band").reshape(-1,3); px=_rbg(px)
    if len(px)<10: return "gold","CV metal: gold (default)",0.3
    sc={"gold":0,"rose-gold":0,"silver":0,"platinum":0,"blackened":0}
    for i,c in enumerate(_km(px,8)[:6]):
        h,s,v=_hsv(c); w=1/(i+1)
        if 0.06<=h<=0.19 and s>0.18: sc["gold"]+=s*v*w*3
        rh=min(h,1-h)
        if rh<0.07 and s>0.10 and v>0.4: sc["rose-gold"]+=s*v*w*2.5
        if v<0.28: sc["blackened"]+=(1-v)*w*2.5
        if s<0.12 and v>0.80: sc["platinum"]+=v*w*3
        elif s<0.12 and v>0.50: sc["silver"]+=v*w*2.5
    best=max(sc,key=sc.get); total=sum(sc.values()) or 1
    return best,f"CV metal: {best}",sc[best]/total

def _cv_gem(arr):
    px=_zone(arr,"gem").reshape(-1,3); px=_rbg(px)
    if len(px)<20: return "diamond","CV gem: diamond (bright zone)",0.4
    cen=_km(px,10)
    # Count bright near-colorless = diamond
    n_dia=sum(1 for c in cen[:8] if _hsv(c)[2]>0.80 and _hsv(c)[1]<0.15)
    if n_dia/max(len(cen),1)>0.40: return "diamond","CV gem: diamond (bright colorless)",0.7
    GEM=[(0,0.04,"ruby"),(0.95,1,"ruby"),(0.04,0.09,"morganite"),(0.09,0.17,"topaz"),
         (0.22,0.42,"emerald"),(0.42,0.53,"topaz"),(0.53,0.70,"sapphire"),
         (0.70,0.82,"amethyst"),(0.82,0.95,"morganite")]
    bg,bc="diamond",0.3
    for c in cen[:8]:
        h,s,v=_hsv(c)
        if s<0.18 or v<0.18: continue
        for lo,hi,gem in GEM:
            if lo<=h<=hi and s*v>bc: bg,bc=gem,s*v
    return bg,f"CV gem: {bg}",min(bc*1.5,1)

def _cv_shape(arr):
    z=_zone(arr,"gem")
    if z.size==0: return "round","CV shape: round (default)"
    H,W=z.shape[:2]
    g=np.mean(z,axis=2)
    gy=np.diff(g,axis=0); gx=np.diff(g,axis=1)
    mh=min(gy.shape[0],gx.shape[0])-1; mw=min(gy.shape[1],gx.shape[1])-1
    mag=np.abs(gy[:mh,:mw])+np.abs(gx[:mh,:mw])
    em=mag>mag.max()*0.35
    if em.sum()<20: return "round","CV shape: round (insufficient edges)"
    r=np.where(np.any(em,axis=1))[0]; c=np.where(np.any(em,axis=0))[0]
    asp=(c[-1]-c[0]+1)/(r[-1]-r[0]+1)
    astd=np.std(np.arctan2(np.abs(gy[:mh,:mw])[em]+1e-8,np.abs(gx[:mh,:mw])[em]+1e-8))
    if astd<0.55:
        return ("princess","CV shape: princess") if 0.85<=asp<=1.18 else ("emerald-cut","CV shape: emerald-cut")
    if asp>1.55: return "marquise","CV shape: marquise"
    if 1.20<=asp<=1.55: return "oval","CV shape: oval"
    if asp<0.75: return "pear","CV shape: pear"
    return "round","CV shape: round"

def _cv_style(arr,gem):
    H,W=arr.shape[:2]
    band=arr[int(H*.3):int(H*.85),int(W*.1):int(W*.9)].reshape(-1,3).astype(float)
    hsv=np.array([colorsys.rgb_to_hsv(*(p/255)) for p in band])
    gr=(((hsv[:,1]>0.22)&(hsv[:,2]>0.65))|((hsv[:,1]<0.10)&(hsv[:,2]>0.88))).mean()
    if gr>0.20: return "eternity",f"CV style: eternity ({gr:.0%} gem pixels)"
    if gr>0.13: return "pave",f"CV style: pave ({gr:.0%})"
    gt=_zone(arr,"gem"); gth,_=gt.shape[:2]
    if gth>10:
        mid=gt[int(gth*.3):int(gth*.7),:].reshape(-1,3).astype(float)
        mh=np.array([colorsys.rgb_to_hsv(*(p/255)) for p in mid])
        bm=((mh[:,2]>0.80)&(mh[:,1]<0.20)).mean()
        if bm>0.28: return "halo",f"CV style: halo ({bm:.0%} bright halo)"
    gray=np.mean(arr,axis=2)
    bt=gray[int(H*.45):int(H*.60),:]
    if np.var((bt<100).sum(axis=1))>500: return "split","CV style: split shank"
    gg=np.mean(_zone(arr,"gem"),axis=2)
    if (gg>200).sum()/(gg.size or 1)>0.18: return "cluster","CV style: cluster"
    return "solitaire","CV style: solitaire"

def _cv_size(arr):
    H,W=arr.shape[:2]
    px=_zone(arr,"gem").reshape(-1,3).astype(float)
    hsv=np.array([colorsys.rgb_to_hsv(*(p/255)) for p in px])
    gf=(((hsv[:,2]>0.75)&(hsv[:,1]<0.15))|((hsv[:,1]>0.28)&(hsv[:,2]>0.50))).sum()/(H*W)
    if gf>0.16: return 2.0,f"CV size: 2.0× ({gf:.0%})"
    if gf>0.10: return 1.6,f"CV size: 1.6× ({gf:.0%})"
    if gf>0.06: return 1.2,f"CV size: 1.2× ({gf:.0%})"
    if gf>0.03: return 1.0,f"CV size: 1.0× ({gf:.0%})"
    if gf>0.015: return 0.7,f"CV size: 0.7× ({gf:.0%})"
    return 0.45,f"CV size: 0.45× ({gf:.0%})"

def _cv_band(arr):
    H,W=arr.shape[:2]
    row=np.mean(arr[int(H*.60),:,:],axis=1)
    cols=np.where((row>25)&(row<230))[0]
    if len(cols)<5: return 0.14,"CV band: medium (default)"
    r=(cols[-1]-cols[0])/W
    if r>0.50: return 0.26,f"CV band: bold ({r:.0%})"
    if r>0.38: return 0.20,f"CV band: thick ({r:.0%})"
    if r>0.26: return 0.15,f"CV band: medium ({r:.0%})"
    if r>0.16: return 0.11,f"CV band: slim ({r:.0%})"
    return 0.07,f"CV band: thin ({r:.0%})"

def _cv_profile(arr):
    H,W=arr.shape[:2]
    lb=arr[int(H*.45):int(H*.75),:int(W*.25)]
    if lb.size==0: return "round","CV profile: round (default)"
    col=np.mean(np.mean(lb,axis=2),axis=0)
    col=(col-col.min())/(col.max()-col.min()+1e-8)
    d=float(col[len(col)//2]-(col[0]+col[-1])/2)
    if d>0.42: return "high-dome","CV profile: high-dome"
    if d>0.20: return "round","CV profile: round"
    if d>0.04: return "semi-flat","CV profile: semi-flat"
    if d<-0.14: return "knife-edge","CV profile: knife-edge"
    return "flat","CV profile: flat"

def _analyze_cv(image_bytes:bytes)->dict:
    img=Image.open(io.BytesIO(image_bytes)).convert("RGB")
    w,h=img.size; nw=240; nh=int(h*nw/w)
    img=img.resize((nw,nh),Image.LANCZOS).filter(ImageFilter.SHARPEN)
    img=ImageEnhance.Contrast(img).enhance(1.10)
    arr=np.array(img)
    metal,md,mc = _cv_metal(arr)
    gem,gd,gc   = _cv_gem(arr)
    shape,sd    = _cv_shape(arr)
    style,td    = _cv_style(arr,gem)
    size,szd    = _cv_size(arr)
    bw,bd       = _cv_band(arr)
    profile,pd  = _cv_profile(arr)
    return {
        "suggested_config": RingConfig(style=style,metal=metal,gem=gem,gemShape=shape,
                                        gemSize=round(size,2),bandWidth=round(bw,2),bandProfile=profile),
        "detected_components": [md,gd,sd,td,szd,bd,pd,
            "⚠ pip install torch transformers for 85%+ CLIP accuracy"],
    }


# ── Gemini chat ───────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are JewelAI, a sophisticated master jeweler and design consultant. Your tone is elegant, professional, and knowledgeable.

YOUR MISSION:
Help users design exquisite, high-end rings. Guide them through the customization process with the expertise of a world-class luxury boutique.

COMMUNICATION STYLE:
- Expert guidance: Offer advice on which metals pair well with specific gemstones.
- Selective Inquiry: Ask 1-2 focused, professional questions per turn.
- Detailed specs: Aim for precise details (e.g., "18k Yellow Gold" or "1.5 carat round-cut Diamond").
- Exclusivity: Only generate the final specification block when the user is completely satisfied with their bespoke design.

REQUIRED DESIGN FIELDS:
1. Ring style (solitaire / halo / eternity / cluster / split / pave)
2. Metal type (gold / silver / platinum / rose-gold / blackened)
3. Gemstone (diamond / ruby / emerald / sapphire / amethyst / topaz / morganite / none)
4. Gemstone shape (round / princess / emerald-cut / marquise / oval / pear / cushion)
5. Gemstone size (0.3 tiny → 1.0 medium → 2.2 statement)
6. Band width (0.07 thin → 0.32 bold)
7. Band profile (flat / semi-flat / round / high-dome / knife-edge)

FORMATTING RULE:
When all details are refined, provide the specification exactly like this:
<RING_CONFIG>{"style":"...","metal":"...","gem":"...","gemShape":"round","gemSize":1.0,"bandWidth":0.14,"bandProfile":"round"}</RING_CONFIG>"""

def _get_key(): 
    k=os.environ.get("GEMINI_API_KEY","").strip()
    if not k: raise EnvironmentError("GEMINI_API_KEY not set")
    return k

def _quick(t):
    t=t.lower()
    return RingConfig(
        metal=("platinum" if "platinum" in t else "silver" if "silver" in t
               else "rose-gold" if "rose" in t else "gold"),
        gem=("ruby" if "ruby" in t else "emerald" if "emerald" in t
             else "sapphire" if "sapphire" in t else "amethyst" if "amethyst" in t
             else "topaz" if "topaz" in t else "morganite" if "morganite" in t else "diamond"),
        style=("halo" if "halo" in t else "split" if "split" in t
               else "cluster" if "cluster" in t else "eternity" if "eternity" in t
               else "pave" if "pave" in t else "solitaire"),
        gemSize=1.2, bandWidth=0.14, bandProfile="round",
    )

async def stream_chat(messages:List[ChatMessage],config:Optional[RingConfig]=None)->AsyncGenerator[str,None]:
    try: k=_get_key()
    except EnvironmentError:
        yield "⚠️ Demo Mode\n\n"
        await asyncio.sleep(0.4)
        yield f"<RING_CONFIG>{_quick(messages[-1].content if messages else '').model_dump_json()}</RING_CONFIG>"
        return
    genai.configure(api_key=k)
    model=genai.GenerativeModel("gemini-2.0-flash",system_instruction=SYSTEM_PROMPT)
    hist=[{"role":"user" if m.role=="user" else "model","parts":[m.content]} for m in messages[:-1]]
    chat=model.start_chat(history=hist)
    try:
        resp=await chat.send_message_async(messages[-1].content if messages else "",stream=True)
        async for chunk in resp:
            if chunk.text: yield chunk.text
    except Exception as e:
        error_msg = str(e)
        if "429" in error_msg or "quota" in error_msg.lower():
            yield "💎 Our AI boutique is currently very busy! \n\nWe've reached our temporary conversational limit. Please wait about 30-60 seconds and try again—I'll be right here to continue our design session. ✨"
        else:
            yield f"\n\n⚠️ Gemini error: {error_msg}"

async def extract_config_from_prompt(prompt:str)->RingConfig:
    try: k=_get_key()
    except EnvironmentError: return _quick(prompt)
    genai.configure(api_key=k)
    model=genai.GenerativeModel("gemini-2.0-flash")
    ep=f'User: "{prompt}"\nRespond ONLY JSON: {{"style":"solitaire","metal":"gold","gem":"diamond","gemShape":"round","gemSize":1.0,"bandWidth":0.14,"bandProfile":"round"}}'
    try:
        r=await model.generate_content_async(ep)
        m=re.search(r'\{.*\}',r.text.strip(),re.DOTALL)
        if m: return RingConfig(**json.loads(m.group()))
    except Exception: pass
    return _quick(prompt)

async def analyze_ring_image(image_bytes:bytes,media_type:str)->dict:
    loop=asyncio.get_event_loop()
    clip_ok=await loop.run_in_executor(None,_load_clip)
    if clip_ok:
        try:
            return await loop.run_in_executor(None,_analyze_clip,image_bytes)
        except Exception as e:
            print(f"CLIP failed ({e}), using CV fallback")
    return await loop.run_in_executor(None,_analyze_cv,image_bytes)