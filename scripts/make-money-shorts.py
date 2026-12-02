# Origin Money Shorts: four animated finance-tip films for the Cineplex.
# Every frame is drawn with PIL and piped straight into ffmpeg (one H.264 file per film).
# Usage: python3 make.py <film-id|all> [--frames t1,t2,...]
import sys, os, math, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1280, 720, 30
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = '/home/claude/finworld'
OUT = os.path.join(ROOT, 'public', 'trailers')
POSTERS = os.path.join(ROOT, 'src', 'assets', 'posters')
HEAD = '/usr/share/fonts/truetype/google-fonts/ofl/archivoblack/ArchivoBlack-Regular.ttf'
BODY = '/usr/share/fonts/truetype/google-fonts/ofl/dmsans/DMSans[opsz,wght].ttf'

BG = (8, 11, 17)
BLUE = (61, 156, 245)
SKY = (143, 203, 255)
WHITE = (238, 244, 252)
MUTED = (140, 156, 178)
GREEN = (47, 191, 113)
RED = (229, 83, 75)
AMBER = (240, 180, 70)

_fc = {}
def font(size, kind='body', wght=500):
    k = (size, kind, wght)
    if k not in _fc:
        if kind == 'head': f = ImageFont.truetype(HEAD, size)
        else:
            f = ImageFont.truetype(BODY, size)
            try: f.set_variation_by_axes([14, wght])
            except Exception: pass
        _fc[k] = f
    return _fc[k]

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease(x): x = clamp(x); return 1 - (1 - x) ** 3
def ease_io(x): x = clamp(x); return x * x * (3 - 2 * x)
def lerp(a, b, t): return a + (b - a) * t
def mix(c, t, base=BG): return tuple(int(lerp(base[i], c[i], clamp(t))) for i in range(3))
def win(t, a, b, fi=0.5, fo=0.5):
    """Visibility 0..1 for something shown from a to b with fade in/out."""
    if t < a or t > b: return 0.0
    return min(ease((t - a) / fi) if fi else 1, ease((b - t) / fo) if fo else 1)

def inr(v):
    """Indian digit grouping: 1234567 -> 12,34,567."""
    v = int(round(v)); s = str(abs(v))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        parts = []
        while len(head) > 2: parts.insert(0, head[-2:]); head = head[:-2]
        if head: parts.insert(0, head)
        s = ','.join(parts + [tail])
    return ('-' if v < 0 else '') + '₹' + s

def lakh(v):
    if v >= 1e7: return f'₹{v/1e7:.2f} crore'
    return f'₹{v/1e5:.1f} lakh'

# ---------------------------------------------------------------- shared background and branding
def make_bg():
    src = Image.open('/mnt/user-data/uploads/be91d55c-image.png').convert('RGB').resize((W, H), Image.LANCZOS)
    a = np.asarray(src).astype(np.float32)
    a = a * 0.32 + np.array(BG, np.float32) * 0.68  # dim the icon pattern
    yy, xx = np.mgrid[0:H, 0:W]
    v = 1 - 0.55 * (((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.8)) ** 2)
    a *= np.clip(v, 0.35, 1)[..., None]
    glow = np.exp(-(((xx - W * 0.5) / (W * 0.45)) ** 2 + ((yy - H * 0.05) / (H * 0.5)) ** 2))
    a += glow[..., None] * np.array([6, 18, 36], np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
BGIMG = None
LOGO = Image.open(os.path.join(ROOT, 'src/assets/brand/origin-logo.png')).convert('RGBA')

def logo(img, w, cx, cy, alpha=1.0):
    l = LOGO.resize((w, int(w * LOGO.height / LOGO.width)), Image.LANCZOS)
    if alpha < 1: l.putalpha(l.getchannel('A').point(lambda p: int(p * clamp(alpha))))
    img.paste(l, (int(cx - l.width / 2), int(cy - l.height / 2)), l)

def text(d, xy, s, f, col, anchor='la', t=1.0, dy=0):
    if t <= 0.01: return
    x, y = xy; y = y + (1 - ease(t)) * 18 + dy
    if '₹' in s and getattr(f, 'path', '') == HEAD:
        # Archivo Black has no rupee glyph: draw it in DM Sans ExtraBold at the same size
        rf = font(f.size, 'body', 800)
        segs = []
        for i, part in enumerate(s.split('₹')):
            if i: segs.append(('₹', rf))
            if part: segs.append((part, f))
        total = sum(d.textlength(a, font=b) for a, b in segs)
        x0 = x - total / 2 if anchor[0] == 'm' else x
        for a, b in segs:
            d.text((x0, y), a, font=b, fill=mix(col, t), anchor='l' + anchor[1]); x0 += d.textlength(a, font=b)
        return
    d.text((x, y), s, font=f, fill=mix(col, t), anchor=anchor)

def chip(d, cx, cy, s, col, t=1.0, size=22):
    if t <= 0.01: return
    f = font(size, 'body', 700)
    w = d.textlength(s, font=f) + 34; h = size + 18
    d.rounded_rectangle((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), radius=h / 2, fill=mix(tuple(int(c * 0.22) for c in col), t), outline=mix(col, t), width=2)
    d.text((cx, cy), s, font=f, fill=mix(col, t), anchor='mm')

def frame_chrome(img, d, t, film, dur):
    """Corner logo, episode tag and a thin progress line."""
    a = clamp((t - 4.2) / 0.6) * clamp((dur - 3.6 - t) / 0.4)
    if a > 0:
        logo(img, 120, 92, 40, a * 0.9)
        d.text((W - 40, 40), f"MONEY SHORTS · EP {film['ep']}", font=font(16, 'body', 700), fill=mix(MUTED, a), anchor='rm')
        d.rectangle((0, H - 4, int(W * t / dur), H), fill=mix(BLUE, a))

def intro(img, d, t, film):
    """0 to 4.2 s: brand bumper then the episode title."""
    if t > 4.4: return
    a1 = win(t, 0.0, 1.9, 0.5, 0.4)
    if a1:
        logo(img, int(lerp(560, 620, t / 2)), W / 2, H / 2 - 30, a1)
        text(d, (W / 2, H / 2 + 60), 'MONEY SHORTS', font(26, 'body', 700), SKY, 'mm', a1)
    a2 = win(t, 2.0, 4.4, 0.45, 0.35)
    if a2:
        text(d, (W / 2, H / 2 - 90), f"EPISODE {film['ep']}", font(22, 'body', 700), BLUE, 'mm', a2)
        text(d, (W / 2, H / 2 - 20), film['title'].upper(), font(64, 'head'), WHITE, 'mm', a2)
        text(d, (W / 2, H / 2 + 50), film['tagline'], font(28, 'body', 500), MUTED, 'mm', a2)

def outro(img, d, t, dur, film):
    a = win(t, dur - 3.6, dur + 1, 0.5, 0)
    if not a: return
    logo(img, 460, W / 2, H / 2 - 60, a)
    text(d, (W / 2, H / 2 + 30), film['takeaway'], font(30, 'body', 700), WHITE, 'mm', a)
    text(d, (W / 2, H / 2 + 92), 'Educational only. Illustrative numbers in simulated money, not financial advice.', font(19, 'body', 500), MUTED, 'mm', a)
    text(d, (W / 2, H / 2 + 122), 'AccoFinTra · Origin', font(18, 'body', 700), BLUE, 'mm', a)

def heading(d, t, a, b, s, sub=None, y=120):
    v = win(t, a, b, 0.5, 0.4)
    text(d, (W / 2, y), s, font(44, 'head'), WHITE, 'mm', v)
    if sub: text(d, (W / 2, y + 52), sub, font(24, 'body', 500), MUTED, 'mm', v)
    return v

# ---------------------------------------------------------------- film 1: the power of SIP
def sip_series(monthly, rate, years):
    r = rate / 12; out = []; inv = 0; val = 0
    for m in range(1, years * 12 + 1):
        val = (val + monthly) * (1 + r); inv += monthly
        if m % 12 == 0: out.append((inv, val))
    return out
SIP = sip_series(5000, 0.12, 20)
SIP25 = sip_series(5000, 0.12, 35)[-1][1]
SIP35 = sip_series(5000, 0.12, 25)[-1][1]

def film_sip(img, d, t, dur):
    # hook
    v = win(t, 4.4, 9.6)
    text(d, (W / 2, H / 2 - 50), '₹5,000 a month.', font(76, 'head'), WHITE, 'mm', v)
    text(d, (W / 2, H / 2 + 30), 'Every month, for 20 years. What does it grow into?', font(30, 'body', 500), MUTED, 'mm', win(t, 5.4, 9.6))
    # chart
    v = heading(d, t, 9.8, 24.2, 'Invested vs value', 'Illustrative 12% a year return, compounded monthly', y=105)
    if v:
        x0, x1, yb, yt = 150, W - 150, H - 120, 200
        top = SIP[-1][1] * 1.08
        prog = ease_io((t - 10.4) / 10.5) * 20
        n = len(SIP); bw = (x1 - x0) / n
        d.line((x0, yb, x1, yb), fill=mix(MUTED, v * 0.6), width=2)
        for i, (inv, val) in enumerate(SIP):
            k = clamp(prog - i)
            if k <= 0: continue
            hx = x0 + i * bw + 4
            hv = (yb - yt) * val / top * ease(k); hi = (yb - yt) * inv / top * ease(k)
            d.rectangle((hx, yb - hv, hx + bw - 8, yb), fill=mix(BLUE, v * (0.55 + 0.45 * k)))
            d.rectangle((hx, yb - hi, hx + bw - 8, yb), fill=mix(SKY, v * 0.95))
            if (i + 1) % 5 == 0: d.text((hx + (bw - 8) / 2, yb + 18), f'Yr {i + 1}', font=font(16, 'body', 600), fill=mix(MUTED, v), anchor='mm')
        yr = int(clamp(prog, 0, 20)); yr = max(1, yr)
        inv, val = SIP[yr - 1]
        lx = x0 + 10
        d.rectangle((lx, 200, lx + 16, 216), fill=mix(SKY, v)); d.text((lx + 26, 208), 'You invested', font=font(20, 'body', 600), fill=mix(MUTED, v), anchor='lm')
        d.text((lx + 200, 208), inr(inv), font=font(24, 'body', 800), fill=mix(SKY, v), anchor='lm')
        d.rectangle((lx, 236, lx + 16, 252), fill=mix(BLUE, v)); d.text((lx + 26, 244), 'Worth', font=font(20, 'body', 600), fill=mix(MUTED, v), anchor='lm')
        d.text((lx + 200, 244), inr(val), font=font(24, 'body', 800), fill=mix(WHITE, v), anchor='lm')
        chip(d, W - 260, 230, f'Year {yr}', BLUE, v)
        g = win(t, 21.2, 24.2, 0.5, 0.4)
        chip(d, W / 2, 300, f'Growth on your money: {inr(SIP[-1][1] - SIP[-1][0])}', GREEN, g, 24)
    # start early
    v = heading(d, t, 24.4, dur - 3.7, 'Start early. Time does the heavy lifting.', 'Same ₹5,000 a month, invested until age 60', y=130)
    if v:
        for k, (age, val, col) in enumerate([(25, SIP25, GREEN), (35, SIP35, AMBER)]):
            a = win(t, 25.2 + k * 1.2, dur - 3.7)
            cy = 290 + k * 150
            text(d, (220, cy), f'Start at {age}', font(34, 'head'), col, 'lm', a)
            bar = (W - 560) * (val / SIP25) * ease((t - 25.6 - k * 1.2) / 1.6)
            if a: d.rounded_rectangle((520, cy - 26, 520 + max(bar, 2), cy + 26), radius=10, fill=mix(col, a * 0.9))
            text(d, (520, cy + 58), lakh(val), font(30, 'body', 800), WHITE, 'lm', a)
        text(d, (W / 2, H - 90), f"Ten years' head start ≈ {SIP25 / SIP35:.1f}x the final value", font(28, 'body', 700), SKY, 'mm', win(t, 28.6, dur - 3.7))

# ---------------------------------------------------------------- film 2: emergency fund
def film_emergency(img, d, t, dur):
    v = win(t, 4.4, 9.6)
    text(d, (W / 2, H / 2 - 50), 'Life does not send a notice.', font(60, 'head'), WHITE, 'mm', v)
    text(d, (W / 2, H / 2 + 30), 'Job loss. Hospital bill. Car repair. Are you ready?', font(30, 'body', 500), MUTED, 'mm', win(t, 5.4, 9.6))
    # the rule: 6 months
    v = heading(d, t, 9.8, 19.4, 'Keep 3 to 6 months of expenses aside', 'Example: monthly expenses of ₹30,000', y=110)
    if v:
        for i in range(6):
            a = v * clamp((t - 11 - i * 0.45) / 0.4)
            x = 190 + i * 160; y = 300
            d.rounded_rectangle((x, y, x + 130, y + 150), radius=16, fill=mix((20, 34, 56), a), outline=mix(BLUE, a), width=3)
            d.text((x + 65, y + 50), f'Month {i + 1}', font=font(20, 'body', 700), fill=mix(MUTED, a), anchor='mm')
            d.text((x + 65, y + 100), '₹30,000', font=font(26, 'body', 800), fill=mix(WHITE, a), anchor='mm')
        chip(d, W / 2, 540, '6 × ₹30,000 = ₹1,80,000 safety net', GREEN, win(t, 14.2, 19.4), 28)
    # jar filling
    v = heading(d, t, 19.6, 27.6, 'Build it step by step', 'Save ₹10,000 a month and it is ready in 18 months', y=110)
    if v:
        jx, jy, jw, jh = W / 2 - 110, 210, 220, 330
        fill = ease_io((t - 20.4) / 6.0)
        d.rounded_rectangle((jx - 6, jy - 6, jx + jw + 6, jy + jh + 6), radius=34, outline=mix(SKY, v), width=5)
        d.rounded_rectangle((jx + 20, jy - 30, jx + jw - 20, jy - 6), radius=8, fill=mix(SKY, v * 0.6))
        fh = (jh - 14) * fill
        if fh > 2: d.rounded_rectangle((jx + 7, jy + jh - 7 - fh, jx + jw - 7, jy + jh - 7), radius=26, fill=mix(GREEN, v * 0.85))
        mo = int(round(fill * 18))
        d.text((W / 2, jy + jh / 2), inr(mo * 10000), font=font(34, 'body', 800), fill=mix(WHITE, v), anchor='mm')
        chip(d, W / 2, jy + jh + 50, f'Month {mo} of 18', BLUE, v)
    # where to keep it
    v = heading(d, t, 27.8, dur - 3.7, 'Keep it safe and easy to reach', y=120)
    if v:
        items = [('Savings account', 'Instant access', GREEN), ('Liquid fund / sweep FD', 'Usually 1 day, a little more interest', SKY), ('Not in shares', 'Prices can fall right when you need cash', RED)]
        for i, (a1, a2, col) in enumerate(items):
            a = win(t, 28.4 + i * 0.7, dur - 3.7)
            y = 230 + i * 120
            if a: d.rounded_rectangle((250, y, W - 250, y + 92), radius=18, fill=mix((16, 24, 38), a), outline=mix(col, a), width=3)
            text(d, (290, y + 32), a1, font(30, 'body', 800), col, 'lm', a)
            text(d, (290, y + 66), a2, font(22, 'body', 500), MUTED, 'lm', a)

# ---------------------------------------------------------------- film 3: 50/30/20
SPLIT = [('Needs', 0.5, BLUE, 'Rent, groceries, bills, EMIs'), ('Wants', 0.3, AMBER, 'Eating out, shopping, trips'), ('Savings', 0.2, GREEN, 'SIP, emergency fund, goals')]
def pie(img, cx, cy, r, prog, a):
    S = 2; lay = Image.new('RGBA', (r * 2 * S + 4, r * 2 * S + 4), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
    start = -90
    for i, (_, f, col, _) in enumerate(SPLIT):
        span = 360 * f * clamp(prog * 3 - i)
        if span > 0.5: ld.pieslice((2, 2, r * 2 * S, r * 2 * S), start, start + span, fill=mix(col, a) + (255,))
        start += 360 * f
    ld.ellipse((r * S * 0.55, r * S * 0.55, r * 2 * S - r * S * 0.55, r * 2 * S - r * S * 0.55), fill=(0, 0, 0, 0))
    lay = lay.resize((r * 2 + 2, r * 2 + 2), Image.LANCZOS)
    hole = Image.new('L', lay.size, 0); ImageDraw.Draw(hole).ellipse((r * 0.55, r * 0.55, r * 2 - r * 0.55 + 2, r * 2 - r * 0.55 + 2), fill=255)
    a_ = lay.getchannel('A'); a_.paste(0, mask=hole); lay.putalpha(a_)
    img.paste(lay, (cx - r, cy - r), lay)

def film_budget(img, d, t, dur):
    v = win(t, 4.4, 9.6)
    text(d, (W / 2, H / 2 - 50), 'Salary day. Then, poof.', font(64, 'head'), WHITE, 'mm', v)
    text(d, (W / 2, H / 2 + 30), 'A simple rule tells every rupee where to go.', font(30, 'body', 500), MUTED, 'mm', win(t, 5.4, 9.6))
    v = heading(d, t, 9.8, 23.6, 'The 50 / 30 / 20 rule', 'Example: take-home pay of ₹60,000 a month', y=100)
    if v:
        prog = ease_io((t - 10.6) / 5.0)
        pie(img, 380, 400, 190, prog, v)
        d.text((380, 385), '₹60,000', font=font(34, 'body', 800), fill=mix(WHITE, v), anchor='mm')
        d.text((380, 422), 'per month', font=font(18, 'body', 500), fill=mix(MUTED, v), anchor='mm')
        for i, (name, f, col, ex) in enumerate(SPLIT):
            a = v * clamp((t - 11.2 - i * 1.6) / 0.6)
            y = 250 + i * 120
            text(d, (660, y), f'{int(f * 100)}%  {name}', font(38, 'head'), col, 'lm', a)
            text(d, (660, y + 44), f'{inr(60000 * f)}  ·  {ex}', font(24, 'body', 600), MUTED, 'lm', a)
    v = heading(d, t, 23.8, dur - 3.7, 'Pay yourself first', 'Move the 20% on salary day, before you spend', y=130)
    if v:
        steps = [('1', 'Salary lands', '₹60,000', SKY), ('2', 'Auto-transfer savings', '₹12,000 to SIP and goals', GREEN), ('3', 'Spend the rest freely', '₹48,000 for needs and wants', AMBER)]
        for i, (n, a1, a2, col) in enumerate(steps):
            a = win(t, 24.6 + i * 1.1, dur - 3.7)
            x = 110 + i * 365
            if a:
                d.rounded_rectangle((x, 300, x + 330, 470), radius=20, fill=mix((16, 24, 38), a), outline=mix(col, a), width=3)
                d.ellipse((x + 20, 318, x + 64, 362), fill=mix(col, a))
                d.text((x + 42, 340), n, font=font(24, 'body', 800), fill=mix(BG, 1) if a > 0.5 else mix(col, a), anchor='mm')
            text(d, (x + 24, 400), a1, font(25, 'body', 800), WHITE, 'lm', a)
            text(d, (x + 24, 436), a2, font(19, 'body', 500), MUTED, 'lm', a)
            if i < 2 and a > 0.3: d.polygon([(x + 336, 375), (x + 356, 385), (x + 336, 395)], fill=mix(col, a))

# ---------------------------------------------------------------- film 4: credit card minimum due trap
def card_payoff(bal, rate_m, pay_fn):
    months = 0; interest = 0; hist = [bal]
    while bal > 1 and months < 600:
        i = bal * rate_m; interest += i; bal += i
        p = min(bal, pay_fn(bal)); bal -= p; months += 1; hist.append(bal)
    return months, interest, hist
MIN = card_payoff(50000, 0.035, lambda b: max(0.05 * b, 500))
FIX = card_payoff(50000, 0.035, lambda b: 5000)

def film_card(img, d, t, dur):
    v = win(t, 4.4, 9.6)
    text(d, (W / 2, H / 2 - 50), '"Minimum due: ₹2,500"', font(60, 'head'), WHITE, 'mm', v)
    text(d, (W / 2, H / 2 + 30), 'Sounds easy on a ₹50,000 bill. Here is the catch.', font(30, 'body', 500), MUTED, 'mm', win(t, 5.4, 9.6))
    v = heading(d, t, 9.8, 24.6, 'Paying only the minimum', 'Illustrative: 3.5% interest a month (about 42% a year), 5% minimum due', y=100)
    if v:
        x0, x1, yb, yt = 170, W - 170, H - 130, 230
        hist = MIN[2]; n = len(hist); prog = ease_io((t - 10.6) / 9.0)
        k = max(2, int(n * prog))
        pts = [(x0 + (x1 - x0) * i / (n - 1), yb - (yb - yt) * hist[i] / 50000) for i in range(k)]
        d.line((x0, yb, x1, yb), fill=mix(MUTED, v * 0.6), width=2)
        hf = FIX[2]; kf = max(2, min(len(hf), int(n * prog)))
        ptf = [(x0 + (x1 - x0) * i / (n - 1), yb - (yb - yt) * hf[i] / 50000) for i in range(kf)]
        d.line(ptf, fill=mix(GREEN, v), width=5)
        d.line(pts, fill=mix(RED, v), width=5)
        mo = k - 1
        chip(d, x1 - 190, 300, f'Minimum only · month {mo}', RED, v)
        chip(d, x1 - 190, 350, f'Fixed ₹5,000 · cleared in {FIX[0]} months', GREEN, win(t, 12, 24.6))
        for yrs in range(0, MIN[0] // 12 + 1, 2):
            xx = x0 + (x1 - x0) * yrs * 12 / (n - 1)
            if xx <= x1: d.text((xx, yb + 20), f'{yrs}y', font=font(16, 'body', 600), fill=mix(MUTED, v), anchor='mm')
    v = heading(d, t, 24.8, dur - 3.7, 'The true cost', y=120)
    if v:
        rows = [('Minimum due only', f'{MIN[0] // 12} years {MIN[0] % 12} months', inr(MIN[1]), RED), ('Fixed ₹5,000 a month', f'{FIX[0]} months', inr(FIX[1]), GREEN)]
        text(d, (700, 210), 'Time to clear', font(20, 'body', 700), MUTED, 'mm', v)
        text(d, (960, 210), 'Interest paid', font(20, 'body', 700), MUTED, 'mm', v)
        for i, (a1, a2, a3, col) in enumerate(rows):
            a = win(t, 25.4 + i * 1.0, dur - 3.7)
            y = 260 + i * 120
            if a: d.rounded_rectangle((180, y, W - 180, y + 92), radius=18, fill=mix((16, 24, 38), a), outline=mix(col, a), width=3)
            text(d, (220, y + 46), a1, font(28, 'body', 800), WHITE, 'lm', a)
            text(d, (700, y + 46), a2, font(28, 'body', 800), col, 'mm', a)
            text(d, (960, y + 46), a3, font(30, 'body', 800), col, 'mm', a)
        text(d, (W / 2, 560), 'Pay the full bill if you can. Never just the minimum.', font(28, 'body', 700), SKY, 'mm', win(t, 27.6, dur - 3.7))

FILMS = {
    'sip': dict(ep=1, title='The Power of SIP', short='POWER OF SIP', tagline='How ₹5,000 a month becomes lakhs', takeaway='Start small. Start early. Stay invested.', fn=film_sip, dur=36, color=0x3d9cf5, key=0),
    'emergency': dict(ep=2, title='Emergency Fund', short='EMERGENCY FUND', tagline='Your money seatbelt', takeaway='Six months of expenses, kept safe and liquid.', fn=film_emergency, dur=36, color=0x2fbf71, key=3),
    'budget': dict(ep=3, title='The 50/30/20 Rule', short='50/30/20 RULE', tagline='Give every rupee a job', takeaway='Needs 50. Wants 30. Savings 20, paid first.', fn=film_budget, dur=36, color=0xf0b446, key=5),
    'creditcard': dict(ep=4, title='The Minimum Due Trap', short='MINIMUM DUE TRAP', tagline='Why credit card debt snowballs', takeaway='Clear the full bill. Interest is the real price.', fn=film_card, dur=36, color=0xe5534b, key=7),
}

def render_frame(fid, t):
    global BGIMG
    if BGIMG is None: BGIMG = make_bg()
    film = FILMS[fid]; dur = film['dur']
    img = BGIMG.copy(); d = ImageDraw.Draw(img)
    intro(img, d, t, film)
    film['fn'](img, d, t, dur)
    outro(img, d, t, dur, film)
    frame_chrome(img, d, t, film, dur)
    # global fade in/out
    g = clamp(t / 0.4) * clamp((dur - t) / 0.6)
    if g < 1: img = Image.blend(Image.new('RGB', (W, H), (0, 0, 0)), img, g)
    return img

# ---------------------------------------------------------------- music: a calm synth bed, different key per film
def music(dur, key, path, sr=44100):
    n = int(dur * sr); t = np.arange(n) / sr
    bpm = 92; beat = 60 / bpm; bar = beat * 4
    base = 220 * 2 ** (key / 12)
    prog = [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -3, 0, 5], [-2, 2, 5, 9]]  # i - VI - III - VII style
    L = np.zeros(n); R = np.zeros(n)
    for b in range(int(dur / bar) + 1):
        ch = prog[b % 4]; s0 = int(b * bar * sr); s1 = min(n, int((b + 1) * bar * sr) + int(0.6 * sr))
        if s0 >= n: break
        tt = t[s0:s1] - b * bar
        env = np.minimum(1, tt / 0.9) * np.exp(-np.maximum(0, tt - bar) * 3)
        for j, semi in enumerate(ch):
            f = base * 2 ** (semi / 12) / 2
            tone = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.003 * tt) + 0.15 * np.sin(2 * np.pi * f * 3.01 * tt))
            pan = 0.3 + 0.4 * (j / 3)
            L[s0:s1] += tone * env * 0.05 * (1 - pan); R[s0:s1] += tone * env * 0.05 * pan
        # bass
        fb = base * 2 ** (ch[0] / 12) / 4
        bass = np.sin(2 * np.pi * fb * tt) * np.exp(-tt * 1.2) * 0.12
        L[s0:s1] += bass; R[s0:s1] += bass
        # arpeggio plucks on eighths
        for e in range(8):
            ts = e * beat / 2; semi = ch[[0, 2, 1, 3, 2, 1, 3, 2][e]] + 12
            p0 = s0 + int(ts * sr); p1 = min(n, p0 + int(0.5 * sr))
            if p0 >= n: continue
            pt = t[p0:p1] - t[p0]
            f = base * 2 ** (semi / 12)
            pl = np.sin(2 * np.pi * f * pt) * np.exp(-pt * 7) * 0.045
            pan = 0.5 + 0.35 * math.sin(e)
            L[p0:p1] += pl * (1 - pan); R[p0:p1] += pl * pan
        # soft kick on 1 and 3, shaker on off-beats after the intro
        if b >= 1:
            for k in (0, 2):
                k0 = s0 + int(k * beat * sr); k1 = min(n, k0 + int(0.3 * sr))
                if k0 >= n: continue
                kt = t[k0:k1] - t[k0]
                kick = np.sin(2 * np.pi * (50 + 60 * np.exp(-kt * 30)) * kt) * np.exp(-kt * 9) * 0.22
                L[k0:k1] += kick; R[k0:k1] += kick
            rng = np.random.default_rng(b)
            for k in range(4):
                h0 = s0 + int((k + 0.5) * beat * sr); h1 = min(n, h0 + int(0.06 * sr))
                if h0 >= n: continue
                ht = t[h0:h1] - t[h0]
                hat = rng.standard_normal(h1 - h0) * np.exp(-ht * 70) * 0.03
                L[h0:h1] += hat * 0.7; R[h0:h1] += hat
    # simple stereo echo for space
    dl = int(beat * 0.75 * sr)
    L[dl:] += R[:-dl] * 0.25; R[dl:] += L[:-dl] * 0.25
    fade = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 2.0)
    st = np.stack([L, R], 1) * fade[:, None]
    st /= max(1e-6, np.abs(st).max()) / 0.85
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((st * 32767).astype('<i2').tobytes())

def poster(fid):
    """2:3 poster for the cinema walls and box office."""
    film = FILMS[fid]; PW, PH = 600, 900
    bg = make_bg().resize((int(H * PW / PH * 1.0), H)).crop((0, 0, int(H * PW / PH), H)).resize((PW, PH), Image.LANCZOS)
    d = ImageDraw.Draw(bg)
    col = tuple((film['color'] >> s) & 255 for s in (16, 8, 0))
    d.rectangle((0, 0, PW, 10), fill=col)
    l = LOGO.resize((360, int(360 * LOGO.height / LOGO.width)), Image.LANCZOS); bg.paste(l, ((PW - 360) // 2, 70), l)
    d.text((PW / 2, 160), 'MONEY SHORTS', font=font(22, 'body', 800), fill=SKY, anchor='mm')
    d.text((PW / 2, 330), f"EPISODE {film['ep']}", font=font(26, 'body', 800), fill=col, anchor='mm')
    words = film['title'].upper().split(' '); lines = []; cur = ''
    for w_ in words:
        if len(cur + ' ' + w_) > 11 and cur: lines.append(cur); cur = w_
        else: cur = (cur + ' ' + w_).strip()
    lines.append(cur)
    for i, ln in enumerate(lines): d.text((PW / 2, 420 + i * 78), ln, font=font(66, 'head'), fill=WHITE, anchor='mm')
    y = 420 + len(lines) * 78 + 30
    d.text((PW / 2, y), film['tagline'], font=font(28, 'body', 600), fill=MUTED, anchor='mm')
    d.rounded_rectangle((PW / 2 - 150, PH - 150, PW / 2 + 150, PH - 96), radius=27, outline=col, width=3)
    d.text((PW / 2, PH - 123), 'IN IMAX · 36 SEC', font=font(22, 'body', 800), fill=col, anchor='mm')
    d.text((PW / 2, PH - 50), 'Educational · simulated money', font=font(18, 'body', 500), fill=MUTED, anchor='mm')
    os.makedirs(POSTERS, exist_ok=True)
    bg.convert('RGB').save(os.path.join(POSTERS, f'{fid}.jpg'), quality=86)

def render(fid):
    film = FILMS[fid]; dur = film['dur']; os.makedirs(OUT, exist_ok=True)
    wav = f'/tmp/{fid}.wav'; music(dur, film['key'], wav)
    tmp = os.path.join(OUT, f'.{fid}.tmp.mp4'); final = os.path.join(OUT, f'{fid}.mp4')
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-i', wav, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                          '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
    for i in range(int(dur * FPS)):
        p.stdin.write(render_frame(fid, i / FPS).tobytes())
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, final)
    poster(fid)
    print(fid, os.path.getsize(final) // 1024, 'KB')

if __name__ == '__main__':
    which = sys.argv[1]
    if '--frames' in sys.argv:
        ts = [float(x) for x in sys.argv[sys.argv.index('--frames') + 1].split(',')]
        for fid in (FILMS if which == 'all' else [which]):
            for tt in ts: render_frame(fid, tt).save(f'/tmp/f_{fid}_{tt}.jpg', quality=85)
            poster(fid)
    else:
        for fid in (FILMS if which == 'all' else [which]): render(fid)
