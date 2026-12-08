#!/usr/bin/env python3
"""Original Hit Cap backdrops, one per WoW version. Procedural (numpy + Pillow): sky gradient, soft clouds,
glow, layered ridge silhouettes and a few version-specific shapes. No game art. 1920x1080 WebP, kept dark so
the sim stays readable on top."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H = 1920, 1080
rng = np.random.default_rng(7)

def hexrgb(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16) for i in (0,2,4)],float)

def vgrad(top, bot, power=1.0):
    t = np.linspace(0,1,H)[:,None]**power
    img = (1-t)[...,None]*hexrgb(top) + t[...,None]*hexrgb(bot)
    return np.repeat(img,W,axis=1)

def noise(scale, octaves=5, seed=0):
    r = np.random.default_rng(seed); out=np.zeros((H,W)); amp=1; tot=0
    for o in range(octaves):
        s = max(2,int(scale/(2**o)))
        small = r.random((H//s+2, W//s+2))
        im = Image.fromarray((small*255).astype(np.uint8)).resize((W,H), Image.BICUBIC)
        out += np.asarray(im,float)/255*amp; tot+=amp; amp*=0.5
    return out/tot

def glow(cx, cy, rx, ry, color, strength):
    y,x = np.mgrid[0:H,0:W]
    d = ((x-cx)/rx)**2+((y-cy)/ry)**2
    return np.exp(-d*2.2)[...,None]*hexrgb(color)*strength

def ridge(base, amp, rough, seed, peaks=None):
    r = np.random.default_rng(seed); n = W
    y = np.zeros(n)
    for o in range(7):
        k = 2**(o+2); a = amp*(rough**o)
        pts = r.random(k+2)*2-1
        y += np.interp(np.linspace(0,k,n), np.arange(k+2), pts)*a
    y = base + y
    if peaks:
        for (px,pw,ph) in peaks: y -= ph*np.exp(-((np.arange(n)-px)/pw)**2)
    return y

def layer(img, ys, color, haze=0.0, hazecolor=None):
    mask = np.zeros((H,W),bool)
    yy = np.arange(H)[:,None]
    mask = yy >= ys[None,:]
    col = hexrgb(color)
    out = img.copy()
    if haze and hazecolor:
        # lighter near the ridge top, fading downward
        depth = np.clip((yy-ys[None,:])/260,0,1)
        c = col*(1-haze*(1-depth)[...,None]) + hexrgb(hazecolor)*haze*(1-depth)[...,None]
        out[mask] = c[mask]
    else:
        out[mask] = col
    return out

def stars(img, n, color='#ffffff', maxy=0.6, size=1.2):
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA')
    r = np.random.default_rng(3); c = [int(v) for v in hexrgb(color)]
    for _ in range(n):
        x=r.random()*W; y=(r.random()**1.6)*H*maxy; a=int(40+r.random()*160); s=size*(0.5+r.random())
        d.ellipse([x-s,y-s,x+s,y+s], fill=(*c,a))
    return np.asarray(im,float)

def embers(img, n, color, seed=11, y0=0.35):
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)); d = ImageDraw.Draw(im,'RGBA')
    r = np.random.default_rng(seed); c=[int(v) for v in hexrgb(color)]
    for _ in range(n):
        x=r.random()*W; y=H*(y0+(1-y0)*(r.random()**0.7)); s=0.8+r.random()*2.2; a=int(60+r.random()*180)
        d.ellipse([x-s,y-s,x+s,y+s],fill=(*c,a))
    return np.asarray(im,float)

def finish(img, name, vignette=0.55, dark=1.0):
    y,x = np.mgrid[0:H,0:W]
    v = 1 - vignette*(((x-W/2)/(W*0.62))**2 + ((y-H*0.45)/(H*0.75))**2)
    img = img*np.clip(v,0.25,1)[...,None]*dark
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    # film grain so gradients don't band
    g = rng.normal(0,2.2,(H,W,1)); im = Image.fromarray((np.asarray(im,float)+g).clip(0,255).astype(np.uint8))
    im.save(f'out/{name}.webp', quality=80, method=6)

def clouds(img, color, strength, scale=380, seed=1, ymin=0.05, ymax=0.7):
    n = noise(scale, 5, seed); n = np.clip((n-0.45)*2.6,0,1)
    y = np.linspace(0,1,H)[:,None]; band = np.clip(1-np.abs((y-(ymin+ymax)/2)/((ymax-ymin)/2)),0,1)
    return img + (n*band)[...,None]*hexrgb(color)*strength/100*0.55

def poly(img, pts, color, alpha=1.0, blur=0):
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)).convert('RGBA')
    ov = Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    d.polygon(pts, fill=(*[int(v) for v in hexrgb(color)], int(255*alpha)))
    if blur: ov = ov.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(Image.alpha_composite(im,ov).convert('RGB'),float)

import os; os.makedirs("out",exist_ok=True)

def mop():   # jade mountains, mist, pagoda silhouettes
    img = vgrad('#0b2b2a','#05110f',0.9)
    img += glow(1300,330,700,320,'#f0b43c',0.55) + glow(560,200,600,260,'#3fd0a8',0.35)
    img = clouds(img,'#79e0c4',46,420,2,0.1,0.55)
    img = stars(img,70,'#d9fff1',0.35,1.0)
    far = ridge(560,95,0.55,21,[(300,170,170),(900,200,230),(1550,170,190),(1800,140,120)])
    img = layer(img,far,'#0e3a36',0.55,'#3fd0a8')
    mid = ridge(690,70,0.55,22,[(500,150,150),(1250,190,210)])
    img = layer(img,mid,'#0a2b28',0.5,'#2aa98a')
    img = clouds(img,'#9ff0d8',22,300,9,0.55,0.8)
    # pagoda on the mid ridge
    def pagoda(cx, base, s, color):
        nonlocal img
        for i in range(4):
            wdt = (110-i*22)*s; top = base-(i+1)*38*s; bot = base-i*38*s
            img = poly(img,[(cx-wdt-26*s,bot),(cx-wdt,top+14*s),(cx+wdt,top+14*s),(cx+wdt+26*s,bot)],color)
            img = poly(img,[(cx-wdt+8*s,top+14*s),(cx-wdt+8*s,top-18*s),(cx+wdt-8*s,top-18*s),(cx+wdt-8*s,top+14*s)],color)
        img = poly(img,[(cx-3*s,base-4*38*s-20*s),(cx+3*s,base-4*38*s-20*s),(cx,base-4*38*s-70*s)],color)
    pagoda(1290, 700, 1.0, '#061a18')
    pagoda(420, 735, 0.6, '#071e1b')
    near = ridge(860,55,0.5,23,[(150,220,120),(1700,260,150)])
    img = layer(img,near,'#041412',0.25,'#145c50')
    finish(img,'mop',0.5,1.0)

def cata():  # volcanic dusk, lava glow, embers
    img = vgrad('#1b0a07','#0a0403',0.8)
    img += glow(960,1000,1100,420,'#ff7a2b',0.85) + glow(300,900,500,260,'#e0382b',0.6) + glow(1700,300,520,220,'#ff9a50',0.18)
    img = clouds(img,'#7a2a14',60,360,4,0.1,0.65)
    far = ridge(640,120,0.6,31,[(700,200,260),(1250,160,200)])
    img = layer(img,far,'#220e09',0.5,'#d2531d')
    mid = ridge(760,80,0.6,32,[(300,170,160),(1500,230,220)])
    img = layer(img,mid,'#160905',0.35,'#a63a14')
    # lava cracks on the foreground
    near = ridge(900,50,0.55,33)
    img = layer(img,near,'#0a0403')
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)); d=ImageDraw.Draw(im,'RGBA'); r=np.random.default_rng(5)
    for _ in range(26):
        x=r.random()*W; y=930+r.random()*140; pts=[(x,y)]
        for k in range(r.integers(4,9)): x+=r.normal(0,60); y+=r.normal(8,18); pts.append((x,y))
        d.line(pts,fill=(255,122,43,int(70+r.random()*120)),width=int(1+r.random()*2.5))
    img = np.asarray(im.filter(ImageFilter.GaussianBlur(0.8)),float)
    img = embers(img,260,'#ffb070',12,0.25)
    finish(img,'cata',0.55,1.0)

def wotlk(): # ice, aurora, spire
    img = vgrad('#07131f','#03070d',0.9)
    # aurora ribbons
    y,x = np.mgrid[0:H,0:W]
    for i,(c,s) in enumerate((('#6cc4ff',0.5),('#8affd8',0.28),('#b89cff',0.22))):
        phase = 0.0035*x + i*1.7
        cy = 250 + i*70 + 70*np.sin(phase) + 30*np.sin(phase*2.3+i)
        a = np.exp(-((y-cy)/(46+18*np.sin(x*0.004+i)))**2)*(0.35+0.65*noise(300,3,40+i))
        img += a[...,None]*hexrgb(c)*s*60/60*1.0
    img += glow(960,150,900,300,'#6cc4ff',0.18)
    img = stars(img,220,'#e8f4ff',0.55,1.0)
    far = ridge(650,110,0.6,41,[(500,200,240),(1350,170,200),(1750,120,140)])
    img = layer(img,far,'#0d2236',0.55,'#6cc4ff')
    mid = ridge(760,70,0.6,42,[(900,230,190)])
    img = layer(img,mid,'#0a1a2a',0.45,'#4a90c0')
    # spire
    sx = 1180
    for (w,h,c) in ((46,380,'#07111c'),(28,470,'#07111c')):
        img = poly(img,[(sx-w,780),(sx-w*0.4,780-h*0.55),(sx,780-h),(sx+w*0.4,780-h*0.55),(sx+w,780)],c)
    img = poly(img,[(sx-70,780),(sx-12,520),(sx-6,520),(sx+30,780)],'#07111c')
    img = clouds(img,'#bfe0ff',20,320,8,0.62,0.85)
    near = ridge(880,50,0.55,43)
    img = layer(img,near,'#050c14',0.35,'#a8d4f4')
    finish(img,'wotlk',0.5,1.0)

def classic(): # golden dawn over rolling hills and a keep
    img = vgrad('#2a1a10','#0d0906',0.85)
    img += glow(900,560,900,300,'#dcb467',0.7) + glow(1550,300,500,200,'#b8402f',0.25)
    img = clouds(img,'#8a5a2a',52,400,6,0.15,0.6)
    far = ridge(640,60,0.55,51,[(400,300,50)])
    img = layer(img,far,'#2a1b12',0.55,'#dcb467')
    mid = ridge(740,50,0.5,52)
    img = layer(img,mid,'#1c120c',0.4,'#a8803a')
    # keep with towers on the mid hill
    kx, ky = 1330, 740
    parts = [(-90,-110,60,110),(-30,-170,60,170),(30,-110,60,110),(70,-150,50,150)]
    for dx,dy,w,h in parts:
        img = poly(img,[(kx+dx,ky),(kx+dx,ky-h),(kx+dx+w,ky-h),(kx+dx+w,ky)],'#120b07')
    for dx,dy,w,h in parts:  # crenellations + roofs
        img = poly(img,[(kx+dx-4,ky-h),(kx+dx+w/2,ky-h-38),(kx+dx+w+4,ky-h)],'#120b07')
    near = ridge(870,45,0.5,53,[(300,260,60)])
    img = layer(img,near,'#0c0705',0.3,'#6b4a22')
    img = embers(img,90,'#ffd89a',14,0.3)
    finish(img,'classic',0.55,1.0)

def sod():  # arcane teal moon over a runed circle
    img = vgrad('#08142a','#040711',0.9)
    img += glow(1350,300,420,420,'#4fd6cf',0.5) + glow(500,900,700,260,'#a584ff',0.25)
    img = stars(img,260,'#cfeeff',0.65,1.1)
    img = clouds(img,'#5a6bd0',28,380,5,0.2,0.6)
    # moon
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)); d=ImageDraw.Draw(im,'RGBA')
    d.ellipse([1350-120,300-120,1350+120,300+120],fill=(210,250,248,235))
    d.ellipse([1350-90,300-130,1350+150,300+110],fill=(8,20,42,255))
    img = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)),float)
    far = ridge(760,70,0.55,61,[(420,240,170),(1500,300,120)])
    img = layer(img,far,'#0b1730',0.5,'#4fd6cf')
    near = ridge(900,45,0.5,62)
    img = layer(img,near,'#050912',0.3,'#2a6f9c')
    # glowing rune circle on the ground
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)).convert('RGBA'); ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    cx,cy = 960,980
    for rx,ry,a in ((520,60,170),(430,48,120),(300,34,90)):
        d.ellipse([cx-rx,cy-ry,cx+rx,cy+ry],outline=(79,214,207,a),width=2)
    for k in range(16):
        t=k/16*2*np.pi; x=cx+np.cos(t)*470; y=cy+np.sin(t)*54
        d.rectangle([x-4,y-9,x+4,y+1],fill=(165,132,255,170))
    ov=ov.filter(ImageFilter.GaussianBlur(0.9))
    img = np.asarray(Image.alpha_composite(im,ov).convert('RGB'),float)
    finish(img,'sod',0.5,1.0)

def tbc():  # shattered sky, fel green, floating islands
    img = vgrad('#1a0f2a','#07090a',0.85)
    img += glow(1300,260,800,300,'#9be23c',0.45) + glow(420,330,520,240,'#ff8a2a',0.35)
    img = clouds(img,'#b0521e',40,340,7,0.1,0.65)
    img = stars(img,120,'#f3ffd6',0.5,1.0)
    # floating islands
    r = np.random.default_rng(71)
    for (cx,cy,w,h,c) in ((420,300,230,120,'#150e12'),(1500,230,300,150,'#120d12'),(1000,420,150,80,'#150e12'),(1750,500,110,60,'#150e12')):
        top = [(cx-w,cy),(cx-w*0.6,cy-18),(cx,cy-26),(cx+w*0.6,cy-16),(cx+w,cy)]
        bot = [(cx+w,cy),(cx+w*0.5,cy+h*0.45),(cx+w*0.12,cy+h),(cx-w*0.1,cy+h*0.8),(cx-w*0.5,cy+h*0.4),(cx-w,cy)]
        img = poly(img,top+bot[1:],c)
        img = poly(img,[(cx-w,cy),(cx+w,cy),(cx+w*0.9,cy+6),(cx-w*0.9,cy+6)],'#9be23c',0.35,2)
    far = ridge(720,90,0.6,72,[(1200,300,200)])
    img = layer(img,far,'#14101a',0.5,'#7a3a2a')
    near = ridge(880,55,0.55,73,[(500,200,90)])
    img = layer(img,near,'#070707',0.3,'#4a2a18')
    img = embers(img,160,'#b6ff5a',15,0.3)
    finish(img,'tbc',0.55,1.0)

def forever(): # fel-green portal arch under a violet sky
    img = vgrad('#120a24','#050806',0.85)
    img += glow(960,520,520,420,'#9be23c',0.55) + glow(1500,250,500,220,'#9b6cff',0.35)
    img = clouds(img,'#4a2a8a',34,420,3,0.1,0.6)
    img = stars(img,150,'#eaffd0',0.5,1.0)
    far = ridge(720,80,0.55,81,[(250,220,150),(1650,260,180)])
    img = layer(img,far,'#0d0a16',0.5,'#6b4ad0')
    # arch
    im = Image.fromarray(img.clip(0,255).astype(np.uint8)).convert('RGBA'); ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    cx,cy = 960,780
    d.pieslice([cx-260,cy-520,cx+260,cy],180,360,fill=(155,226,60,120))
    ov = ov.filter(ImageFilter.GaussianBlur(22)); im = Image.alpha_composite(im,ov)
    ov2=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov2)
    d.arc([cx-300,cy-560,cx+300,cy+40],180,360,fill=(8,10,9,255),width=70)
    d.rectangle([cx-335,cy-260,cx-265,cy+130],fill=(8,10,9,255)); d.rectangle([cx+265,cy-260,cx+335,cy+130],fill=(8,10,9,255))
    d.arc([cx-250,cy-500,cx+250,cy],180,360,fill=(190,255,110,200),width=3)
    ov2 = ov2.filter(ImageFilter.GaussianBlur(0.8))
    img = np.asarray(Image.alpha_composite(im,ov2).convert('RGB'),float)
    near = ridge(900,50,0.55,82,[(960,420,10)])
    img = layer(img,near,'#050706',0.3,'#2c6a24')
    img = embers(img,120,'#c7ff70',16,0.35)
    finish(img,'forever',0.55,1.0)

for fn in (mop,cata,wotlk,classic,sod,tbc,forever):
    if len(sys.argv)>1 and fn.__name__ not in sys.argv[1:]: continue
    fn(); print('made',fn.__name__)
