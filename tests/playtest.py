"""Automated playtest of the single-file build, opened straight from disk (file://) in headless Chromium.
Usage: python3 tests/playtest.py file:///abs/path/dist/index.html ./shots
"""
import sys, json, math
from playwright.sync_api import sync_playwright

URL = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else '.'
ROADS = [-325, -275, -225, -175, -125, -75, -25, 25, 75, 125, 175, 225, 275, 325]
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
results, errors = [], []

def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{detail}]' if detail else ''))

snap = lambda p: p.evaluate('window.__finworld && window.__finworld.debugSnapshot()')
def hold(page, key, ms): page.keyboard.down(key); page.wait_for_timeout(ms); page.keyboard.up(key)

def start(page, name='Tester'):
    page.goto(URL)
    page.wait_for_selector('text=WELCOME TO ORI', timeout=20000)
    page.fill('#g-name', name)
    page.click('text=Play now')
    page.wait_for_selector('[data-go]', timeout=40000)

def go_door(page, bid):
    page.evaluate(f"""(() => {{ const g = window.__finworld; if (g.inside) g.exitInterior(); const d = g.city.doors.find(d => d.building && d.building.id === '{bid}');
        g.player.place(d.x, d.z, d.face); g.cam.snapBehind(d.face); }})()""")
    page.wait_for_timeout(400)

def counter(page, interior, cid):
    """Walk into a building's interior, stand at a counter and press E."""
    page.evaluate(f"""(() => {{ const g = window.__finworld; g.panels.close(); g.dialogue.close(); if (g.inside && g.inside.key !== '{interior}') g.exitInterior();
        if (!g.inside) g.enterInterior('{interior}'); const s = g.inside.spots.find(s => s.kind === 'counter' && s.counter.def.id === '{cid}');
        g.player.place(s.x, s.z, s.counter.face); }})()""")
    page.wait_for_timeout(350)
    page.keyboard.press('e'); page.wait_for_selector('.panel', timeout=4000); page.wait_for_timeout(300)

def close_panel(page):
    page.keyboard.press('Escape'); page.wait_for_timeout(250)

with sync_playwright() as p:
    browser = p.chromium.launch(args=ARGS)
    ctx = browser.new_context(viewport={'width': 1280, 'height': 760})
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.on('console', lambda m: errors.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
    page.goto(URL)
    page.wait_for_selector('text=WELCOME TO ORI', timeout=20000)
    page.screenshot(path=f'{OUT}/01-start.png')
    check('guest start screen, no login required', page.is_visible('text=Play now') and page.is_visible('text=no sign-up'))
    page.fill('#g-name', 'Tester'); page.click('text=Play now')
    page.wait_for_selector('[data-go]', timeout=40000)
    check('welcome shows ₹10,00,000 virtual', page.is_visible('text=₹10,00,000'))
    page.click('[data-go]'); page.wait_for_selector('.demo-card', timeout=8000)
    check('first-time players get the how-to-play demo', page.is_visible('text=Learn money by living it'))
    for _ in range(6): page.click('[data-next]'); page.wait_for_timeout(150)
    page.wait_for_timeout(2000)
    check('demo hands over to the 7-step guided tour', page.is_visible('.tutorial') and '1/7' in page.inner_text('.tutorial'))
    page.screenshot(path=f'{OUT}/02-spawn.png')
    check('new player wakes up inside the home', snap(page)['inside'] == 'home')
    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(500)
    # Software rendering in CI is slow; Low graphics keeps the simulation close to real time for timing checks.
    page.evaluate('window.__finworld._applySettings({ graphics: "low" })'); page.wait_for_timeout(1500)
    s0 = snap(page)
    check('renderer drawing the bigger city', s0['calls'] > 10, f"calls={s0['calls']} tris={s0['triangles']}")
    check('21 NPCs present', len(s0['npcs']) == 21)

    page.click('#world', position={'x': 640, 'y': 600})
    hold(page, 'w', 4000)
    s1 = snap(page)
    check('W moves the player', math.hypot(s1['player']['x'] - s0['player']['x'], s1['player']['z'] - s0['player']['z']) > 2, f"{s0['player']} -> {s1['player']} fps {s1['fps']}")

    # cars move along roads
    c0 = snap(page)['cars']; page.wait_for_timeout(5000); c1 = snap(page)['cars']
    moved = sum(1 for a, b in zip(c0, c1) if math.hypot(a['x'] - b['x'], a['z'] - b['z']) > 2)
    check('cars drive', moved >= len(c0) // 2, f'{moved}/{len(c0)} moved')
    on_road = all(min(abs(c['x'] - r) for r in ROADS) < 4.5 or min(abs(c['z'] - r) for r in ROADS) < 4.5 for c in c1)
    check('cars stay on roads', on_road)
    # a car stops for the player standing in its lane
    stopped = page.evaluate("""(() => { const g = window.__finworld; const J = (v) => Math.min(...[-125,-75,-25,25,75,125].map(r => Math.abs(v - r)));
        const pick = g.traffic.cars.findIndex(c => { const along = Math.abs(Math.sin(c.heading)) > 0.9 ? c.pos.x : c.pos.z; return J(along + 6 * Math.sign(Math.abs(Math.sin(c.heading)) > 0.9 ? Math.sin(c.heading) : Math.cos(c.heading))) > 14 && c.speed > 1; });
        if (pick > 0) { const t = g.traffic.cars[0]; g.traffic.cars[0] = g.traffic.cars[pick]; g.traffic.cars[pick] = t; }
        const c = g.traffic.cars[0];
        const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
        g.player.place(c.pos.x + fx * 6, c.pos.z + fz * 6); return true; })()""")
    sp = 99
    for _ in range(10):
        page.wait_for_timeout(500); sp = min(sp, page.evaluate('window.__finworld.traffic.cars[0].speed'))
    check('car brakes for the player', sp < 0.6, f'speed={sp:.2f}')
    page.evaluate("(() => { const g = window.__finworld; const c = g.traffic.cars[0]; g.player.place(c.pos.x + 30, c.pos.z + 30); })()")
    page.evaluate("window.__finworld.player.place(-10, -22, 0)")
    page.wait_for_timeout(1200)
    page.screenshot(path=f'{OUT}/03-street-traffic.png')

    # Mouse look: one click captures the pointer, then plain mouse movement turns the camera
    page.click('#world', position={'x': 640, 'y': 400}); page.wait_for_timeout(200)
    yaw0 = page.evaluate('window.__finworld.cam.yaw')
    page.evaluate("for (let i = 0; i < 10; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: 20, movementY: 0 }))"); page.wait_for_timeout(300)
    yaw1 = page.evaluate('window.__finworld.cam.yaw')
    check('mouse moves the camera without dragging', page.evaluate('window.__finworld.input.locked') and abs(yaw1 - yaw0) > 0.2, f'{yaw0:.2f}->{yaw1:.2f}')
    page.keyboard.press('Escape'); page.evaluate('document.exitPointerLock()'); page.wait_for_timeout(300)
    check('Esc frees the cursor without opening the menu', not page.evaluate('window.__finworld.input.locked') and not page.is_visible('.menu-tabs'))
    # Parth and Aanya greet visitors at the plaza outside office hours (9 to 6 they are in their cabins)
    page.evaluate('window.__finworld.state.clockHour = 7.5; window.__finworld.clock.t = 0'); page.wait_for_timeout(2000)
    pa = page.evaluate("(() => { const g = window.__finworld; const a = g.npcs.byId('financial-expert').pos, b = g.npcs.byId('fund-manager').pos; return [a.x, a.z, b.x, b.z]; })()")
    check('Parth and Aanya greet visitors at AccoFinTra Tower, far enough apart that name tags never overlap', all(math.hypot(x, z - 10.5) < 6 for x, z in [(pa[0], pa[1]), (pa[2], pa[3])]) and math.hypot(pa[0] - pa[2], pa[1] - pa[3]) > 6, json.dumps(pa))
    page.evaluate("(() => { const g = window.__finworld; g.player.place(0, 18, Math.PI); g.cam.snapBehind(Math.PI); g.cam.pitch = 0.1; g.cam.targetDistance = 6; })()"); page.wait_for_timeout(1200)
    check('leaders are out at the plaza after office hours', page.evaluate("(() => { const n = window.__finworld.npcs; const a = n.byId('financial-expert'), b = n.byId('fund-manager'); return !a.onDuty && !b.onDuty && a.object.visible && b.object.visible && (a.label.visible || b.label.visible); })()"))
    page.screenshot(path=f'{OUT}/02b-parth-aanya.png')
    page.evaluate('window.__finworld.state.clockHour = 10; window.__finworld.clock.t = 0'); page.wait_for_timeout(300)
    # Up arrow opens the phone, Down arrow closes it
    page.keyboard.press('ArrowUp'); page.wait_for_timeout(300)
    check('Up arrow opens the phone', page.is_visible('.phone'))
    page.keyboard.press('ArrowDown'); page.wait_for_timeout(300)
    check('Down arrow closes the phone', not page.is_visible('.phone'))
    # GPS route along the roads
    page.evaluate("window.__finworld.goTo('accofintra-hq')"); page.wait_for_timeout(1500)
    rl = page.evaluate('window.__finworld.gps.route ? window.__finworld.gps.route.length : 0')
    check('GPS draws a road route to the waypoint', rl >= 3 and page.evaluate('window.__finworld.gps.mesh.visible'), f'{rl} points')
    page.evaluate("(() => { const g = window.__finworld; g.player.place(25 - 4.3, 10, Math.PI); g.cam.snapBehind(Math.PI); g.cam.pitch = 0.45; g.cam.targetDistance = 11; })()"); page.wait_for_timeout(1800)
    page.screenshot(path=f'{OUT}/02c-gps.png')
    page.evaluate('window.__finworld.waypoint = null'); page.wait_for_timeout(200)

    # Drive the player's car
    page.evaluate("(() => { const g = window.__finworld; g.player.place(g.car.pos.x - 2.3, g.car.pos.z, 0); })()")
    page.wait_for_timeout(300)
    check('prompt to drive own car', snap(page)['target'] == 'Drive your car')
    page.keyboard.press('e'); page.wait_for_timeout(300)
    c0 = snap(page)['myCar']
    hold(page, 'w', 1500)
    page.keyboard.down('d'); hold(page, 'w', 2000); page.keyboard.up('d')
    c1 = snap(page)['myCar']
    check('driver sits visibly in the car', page.evaluate('window.__finworld.player.object.parent === window.__finworld.car.mesh && window.__finworld.player.object.visible'))
    check('car drives and turns', c1['driving'] and math.hypot(c1['x'] - c0['x'], c1['z'] - c0['z']) > 8 and abs(c1['heading'] - c0['heading']) > 0.2, json.dumps(c1))
    page.screenshot(path=f'{OUT}/03b-driving.png')
    hold(page, 'Space', 1800)
    page.keyboard.press('e'); page.wait_for_timeout(300)
    check('get out of the car', not snap(page)['myCar']['driving'] and page.evaluate('window.__finworld.player.object.visible'))
    # crash test: drive into the Bank wall
    page.evaluate("(() => { const g = window.__finworld; g.car.pos.x = -30; g.car.pos.z = 4; g.car.heading = -Math.PI/2; g.player.place(-30, 1.5, 0); g._enterCar(); })()")
    page.wait_for_timeout(200)
    hold(page, 'w', 6000)
    cx = snap(page)['myCar']['x']
    check('car cannot drive through a building', -34.2 + 1.8 < cx < -31, f'x={cx:.2f}')
    hold(page, 'Space', 1500); page.evaluate('window.__finworld._exitCar()'); page.wait_for_timeout(200)

    # Round 8: walk into AccoFinTra Tower through its door
    go_door(page, 'accofintra-hq'); page.keyboard.press('e'); page.wait_for_timeout(600)
    check('pressing E at the tower door walks you inside', snap(page)['inside'] == 'tower')
    page.wait_for_timeout(900); page.screenshot(path=f'{OUT}/04a-tower-hall.png')
    staff = page.evaluate("(() => { const g = window.__finworld; return g.inside.counters.filter(c => (c.staff.agent && c.staff.agent.root.visible) || c.staff.colleague.root.visible).length; })()")
    check('all 15 tower counters and 2 cabins are staffed', staff == 17, str(staff))
    page.evaluate("(() => { const g = window.__finworld; g.exitInterior(); })()"); page.wait_for_timeout(300)
    check('leaving puts you back outside the tower door', snap(page)['inside'] is None and snap(page)['player']['z'] > 4)

    # Stock Exchange trading hall: buy shares at the trading counter (or an after-market order when closed)
    page.evaluate('window.__finworld.state.clockHour = 11; window.__finworld.clock.t = 0'); page.wait_for_timeout(200)
    counter(page, 'exchange', 'trading')
    cash0 = snap(page)['cash']; amo0 = page.evaluate('(window.__finworld.fin.amo || []).length')
    page.fill('#qty', '10'); page.click('[data-buy]'); page.wait_for_timeout(300)
    cash1 = snap(page)['cash']; amo1 = page.evaluate('(window.__finworld.fin.amo || []).length')
    check('buy 10 shares at the trading counter (with charges, or as an after-market order)', cash1 < cash0 or amo1 > amo0, f'{cash0:.0f} -> {cash1:.0f}, amo {amo0}->{amo1}')
    check('every trade shows its charges', page.is_visible('text=/buy charges/'))
    page.screenshot(path=f'{OUT}/04-exchange-trade.png')
    close_panel(page)
    counter(page, 'exchange', 'etf-desk')
    check('ETF counter works', page.is_visible('text=ORIGIN Gold ETF'))
    close_panel(page)
    page.evaluate("(() => { const g = window.__finworld; g.player.place(0, 8, Math.PI); g.cam.snapBehind(Math.PI); g.cam.pitch = 0.15; })()"); page.wait_for_timeout(1200)
    page.screenshot(path=f'{OUT}/04b-trading-hall.png')
    page.evaluate('window.__finworld.state.clockHour = 20; window.__finworld.clock.t = 0'); page.wait_for_timeout(300)
    r = page.evaluate("(() => { const g = window.__finworld; return g.fin.buyShares('AFT', 1); })()")
    check('after 3:30 pm an order waits as an after-market order', r.get('amo') is True)
    page.evaluate("(() => { const g = window.__finworld; g.fin.cancelAMO(g.fin.amo[g.fin.amo.length - 1].id); g.state.clockHour = 11; g.clock.t = 0; g.exitInterior(); })()"); page.wait_for_timeout(300)

    # Mutual funds: invest + SIP
    counter(page, 'tower', 'mutual-fund')
    check('the Mutual Funds counter is served by Vansh in office hours', page.is_visible('text=Talk to Vansh'))
    page.fill('#amt', '25000'); page.click('[data-buy]'); page.wait_for_timeout(200)
    close_panel(page)
    counter(page, 'tower', 'sip-desk')
    page.fill('#s-amt', '5000'); page.click('[data-start]'); page.wait_for_timeout(200)
    check('SIP started', page.is_visible('text=Your SIPs') and page.locator('[data-stop]').count() == 1)
    page.screenshot(path=f'{OUT}/05-mf-sip.png')
    close_panel(page)

    # Bank: FD + interest wall maths
    counter(page, 'bank', 'bank-deposits')
    page.click('[data-fd]'); page.wait_for_timeout(200)
    check('FD opened at the deposits counter', page.is_visible('text=FD 12 m'))
    page.screenshot(path=f'{OUT}/06a-bank-counter.png')
    close_panel(page)
    counter(page, 'bank', 'bank-manager')
    page.evaluate("(() => { const s = (id, v) => { const i = document.querySelector(id); i.value = v; i.dispatchEvent(new Event('input')); }; s('#iw-y', 20); s('#iw-r', 10); s('#iw-n', 1); })()")
    txt = page.inner_text('[data-c]').replace(' ', '')
    check('interest wall: ₹1L @10% yearly 20y = ₹6,72,750', txt == '₹6,72,750', txt)
    close_panel(page)
    counter(page, 'bank', 'bank-loans')
    page.click('.menu-tabs >> text=EMI / Loan Calculator'); page.wait_for_timeout(200)
    page.screenshot(path=f'{OUT}/06-bank-emi.png')
    close_panel(page)

    # Government Savings Office: PPF
    counter(page, 'tower', 'govt-savings')
    page.fill('#ppf', '50000'); page.click('[data-ppf]'); page.wait_for_timeout(200)
    check('PPF deposit made', page.is_visible('text=Balance ₹50,000'))
    page.screenshot(path=f'{OUT}/07-govt-schemes.png')
    close_panel(page)

    # Calculator Centre
    counter(page, 'calc', 'calc-retire')
    check('Calculator Centre: helper counter opens the retirement calculator', page.is_visible('text=Corpus needed at 60') and page.is_visible('text=Tara says'))
    page.screenshot(path=f'{OUT}/08-calculators.png')
    close_panel(page)

    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(200)
    # Portfolio + time travel
    page.keyboard.press('p'); page.wait_for_selector('text=My Portfolio')
    page.click('.menu-tabs >> text=Time'); page.click('[data-adv="30"]'); page.wait_for_timeout(400)
    page.click('.menu-tabs >> text=Overview'); page.wait_for_timeout(200)
    page.screenshot(path=f'{OUT}/09-portfolio.png')
    sd = snap(page)['simDate']
    check('fast-forward one month moves the sim date', sd >= '2026-05-01', sd)
    page.click('.menu-tabs >> text=Transactions'); page.wait_for_timeout(200)
    check('SIP instalment ran during the skipped month', page.locator('text=AccoFinTra Index Fund').count() >= 1 and page.locator('td >> text=/SIP|AccoFinTra/').count() >= 2)
    check('ledger says entries cannot be edited', page.is_visible('text=can never be edited or deleted'))
    page.screenshot(path=f'{OUT}/10-transactions.png')
    close_panel(page)

    # Helper agent: typed question with referral (evening: agents are off duty and out in the city)
    page.evaluate('window.__finworld.state.clockHour = 19.5; window.__finworld.clock.t = 0'); page.wait_for_timeout(300)
    page.evaluate("""(() => { const g = window.__finworld; const n = g.npcs.byId('mf-advisor');
        g.player.place(n.pos.x + 1.4, n.pos.z, -Math.PI/2); })()""")
    page.wait_for_timeout(300)
    page.keyboard.press('e')
    try: page.wait_for_selector('.dlg', timeout=5000)
    except Exception:
        page.screenshot(path=f'{OUT}/dbg-agent.png'); print('DBG', page.evaluate("(() => { const g = window.__finworld; const n = g.npcs.byId('mf-advisor'); return JSON.stringify([n.pos, g.player.pos, g.inside && g.inside.key, !!document.querySelector('.panel'), document.querySelector('.prompt')?.innerText]); })()"))
        raise
    page.fill('.dlg-ask input', 'How is my EMI calculated?'); page.keyboard.press('Enter'); page.wait_for_timeout(300)
    check("agent answers and refers to the Loan Officer", page.is_visible("text=really Rydham's area") and page.is_visible('text=Show me where'))
    page.screenshot(path=f'{OUT}/11-agent-ask.png')
    page.click('[data-find]'); page.wait_for_timeout(300)
    check('find-agent sets a live waypoint', page.is_visible('text=Rydham ·'))
    close_panel(page)

    # The leader answers anything without handing off
    page.evaluate("""(() => { const g = window.__finworld; const n = g.npcs.byId('financial-expert');
        g.player.place(n.pos.x + 1.4, n.pos.z, -Math.PI/2); g._interact({ kind: 'npc', npc: n }); })()""")
    page.wait_for_selector('.dlg')
    page.fill('.dlg-ask input', 'What is a SIP?'); page.keyboard.press('Enter')
    page.wait_for_selector('.aichat', timeout=6000); page.wait_for_timeout(2500)
    msgs = page.evaluate("[...document.querySelectorAll('.aichat-msg.assistant')].map(m => m.textContent).join(' | ')")
    check('asking Parth opens the AI chat and gets an answer (offline notes on file://)', 'systematic investment' in msgs.lower(), msgs[-160:])
    page.screenshot(path=f'{OUT}/11b-parth.png')
    close_panel(page)
    page.evaluate('window.__finworld.state.clockHour = 11; window.__finworld.clock.t = 0'); page.wait_for_timeout(200)

    # Style Studio: buy and wear clothes
    go_door(page, 'clothing-store')
    page.evaluate("(() => { const g = window.__finworld; g.panels.close(); g.dialogue.close(); g.openBuilding(g.city.doors.find(d => d.building && d.building.id === 'clothing-store').building); })()")
    page.wait_for_selector('.panel'); page.wait_for_timeout(300)
    page.locator('[data-buy="suit"]').click(); page.wait_for_timeout(200)
    page.locator('[data-buy="glasses"]').click(); page.wait_for_timeout(200)
    eq = page.evaluate('window.__finworld.state.avatar.equipped')
    check('buy clothes equips them', 'top' in eq and 'glasses' in eq, json.dumps(eq))
    page.screenshot(path=f'{OUT}/14-style-studio.png')
    close_panel(page)

    # Car showroom: loan purchase
    go_door(page, 'car-showroom')
    page.evaluate("(() => { const g = window.__finworld; g.panels.close(); g.dialogue.close(); g.openBuilding(g.city.doors.find(d => d.building && d.building.id === 'car-showroom').building); })()")
    page.wait_for_selector('.panel'); page.wait_for_timeout(300)
    page.click('[data-car="volt"]'); page.wait_for_timeout(150)
    page.click('[data-mode="loan"]'); page.wait_for_timeout(150)
    page.screenshot(path=f'{OUT}/15-showroom.png')
    page.click('[data-buy]'); page.wait_for_timeout(300)
    act_car = page.evaluate('window.__finworld.car.catalogId')
    page.click('[data-car="scoot"]'); page.wait_for_timeout(150); page.click('[data-mode="full"]'); page.wait_for_timeout(100); page.click('[data-buy]'); page.wait_for_timeout(300)
    page.evaluate("(() => { const g = window.__finworld; g.panels.close(); g._enterCar(); })()"); page.wait_for_timeout(400)
    page.evaluate("(() => { const g = window.__finworld; g.cam.yaw = g.car.heading + 2.3; g.cam.pitch = 0.25; g.cam.targetDistance = 4.5; })()"); page.wait_for_timeout(1200)
    page.screenshot(path=f'{OUT}/15b-scooter-rider.png')
    check('riding the scooter shows the rider', page.evaluate("window.__finworld.car.rider === 'scooter' && window.__finworld.player.char.seated === 'ride'"))
    page.evaluate("(() => { const g = window.__finworld; g._exitCar(); g.useCar(g.fin.garage.find(c => c.catalogId === 'volt').id); g.openBuilding(g.city.doors.find(d => d.building && d.building.id === 'car-showroom').building); })()"); page.wait_for_timeout(300)
    check('buy an EV on a car loan; it becomes the active car', act_car == 'volt' and page.evaluate("window.__finworld.fin.loans.some(l => l.kind === 'car')"))
    close_panel(page)

    # Phone
    page.keyboard.press('t'); page.wait_for_selector('.phone')
    page.screenshot(path=f'{OUT}/16-phone-home.png')
    page.click('[data-app="avatar"]'); page.wait_for_timeout(200)
    page.click('[data-hs="long"]'); page.wait_for_timeout(600)
    check('avatar editor changes hairstyle', page.evaluate("window.__finworld.state.avatar.hairStyle") == 'long')
    page.screenshot(path=f'{OUT}/17-phone-avatar.png')
    page.click('[data-home]'); page.click('[data-app="garage"]'); page.wait_for_timeout(200)
    check('garage lists owned vehicles', page.locator('.phone .card-in').count() == 3)
    volt_id = page.evaluate("window.__finworld.fin.garage.find(c => c.catalogId === 'volt').id")
    page.locator(f'[data-summon="{volt_id}"]').click(); page.wait_for_timeout(300)
    pp = snap(page)['player']; mc = snap(page)['myCar']
    check('summon brings the car next to you', math.hypot(pp['x'] - mc['x'], pp['z'] - mc['z']) < 6, f"{pp['x']:.1f},{pp['z']:.1f} vs {mc['x']:.1f},{mc['z']:.1f}")
    page.evaluate('window.__finworld._advanceSim(35)'); page.wait_for_timeout(200)
    page.keyboard.press('t'); page.wait_for_selector('.phone'); page.click('[data-app="messages"]'); page.wait_for_timeout(200)
    check('agents text you after a month (SIP, EMI, fuel)', page.locator('.phone .msg').count() >= 3, str(page.locator('.phone .msg').count()))
    page.screenshot(path=f'{OUT}/18-phone-messages.png')
    page.click('[data-home]'); page.click('[data-app="contacts"]'); page.wait_for_timeout(200)
    page.click('[data-call="tax-consultant"]'); page.wait_for_selector('.dlg')
    check('call an agent from the phone', page.is_visible('text=on call'))
    page.keyboard.press('Escape'); page.wait_for_timeout(200)

    # Round 7: Academy course, Job Centre, salary, Credit Bureau, fuel station, Tax Office
    counter(page, 'tower', 'academy')
    page.click('[data-open="money"]'); page.wait_for_timeout(150)
    for qi in range(5): page.click(f'[data-q="{qi}:0"]'); page.wait_for_timeout(60)
    page.click('[data-submit]'); page.wait_for_timeout(300)
    check('Academy quiz awards a certificate', page.evaluate("!!window.__finworld.fin.life.certs.money"))
    close_panel(page)
    counter(page, 'tower', 'job-centre')
    page.click('[data-job="developer"]'); page.wait_for_timeout(300)
    check('Job Centre hires you', page.evaluate("window.__finworld.fin.life.job && window.__finworld.fin.life.job.id") == 'developer')
    page.screenshot(path=f'{OUT}/16b-job-centre.png')
    close_panel(page)
    page.evaluate('window.__finworld._advanceSim(35)'); page.wait_for_timeout(300)
    check('salary is credited at month end', page.evaluate("window.__finworld.fin.ledger.some(e => e.type === 'salary')"))
    counter(page, 'tower', 'credit-bureau')
    check('Credit Bureau shows a report', page.is_visible('text=Accounts on your report'))
    close_panel(page)
    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(200)
    page.evaluate("(() => { const g = window.__finworld; const fs = g.city.fuelStation; g._parkCarAt(fs.x, fs.z + 4, 0); g.fin.garage.find(c => c.id === g.state.activeCar).fuel = 0.2; })()"); page.wait_for_timeout(200)
    go_door(page, 'fuel-station'); page.keyboard.press('e'); page.wait_for_selector('.panel', timeout=4000); page.wait_for_timeout(300)
    page.click('[data-full]'); page.wait_for_timeout(300)
    check('fuel station fills the tank', page.evaluate("window.__finworld.fin.carFuel(window.__finworld.state.activeCar)") > 0.99)
    page.screenshot(path=f'{OUT}/16c-fuel.png')
    close_panel(page)
    counter(page, 'tower', 'tax-office')
    check('Tax desk compares both regimes', page.is_visible('text=New regime') and page.is_visible('text=Old regime'))
    close_panel(page)
    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(200)
    page.evaluate("(() => { const g = window.__finworld; g.player.place(0, 40, Math.PI); g.cam.snapBehind(Math.PI); g.cam.pitch = -0.45; g.cam.targetDistance = 8; })()"); page.wait_for_timeout(1500)
    page.screenshot(path=f'{OUT}/16d-tower-logo.png')

    # Round 8: your home, the city bus, an auto-rickshaw and lane discipline
    go_door(page, 'home'); page.keyboard.press('e'); page.wait_for_timeout(600)
    check('walk into your home', snap(page)['inside'] == 'home')
    page.wait_for_timeout(800); page.screenshot(path=f'{OUT}/16e-home.png')
    page.evaluate("(() => { const g = window.__finworld; const s = g.inside.spots.find(s => s.action === 'garage'); g.player.place(s.x, s.z, 0); })()"); page.wait_for_timeout(300)
    check('garage prompt at home', snap(page)['target'] == 'Take your vehicle out')
    page.keyboard.press('e'); page.wait_for_timeout(500)
    check('drive straight out of your garage', snap(page)['inside'] is None and snap(page)['myCar']['driving'])
    page.evaluate('window.__finworld._exitCar()'); page.wait_for_timeout(200)
    page.evaluate("(() => { const g = window.__finworld; const d = g.city.doors.find(d => d.type === 'bus' && d.stop.id === 'bs-tower'); g.player.place(d.x, d.z, d.face); })()"); page.wait_for_timeout(400)
    check('bus stop prompt', snap(page)['target'] == 'Take the city bus')
    page.keyboard.press('e'); page.wait_for_selector('[data-v="bs-bank"]', timeout=4000)
    cash0 = snap(page)['cash']
    page.click('[data-v="bs-bank"]'); page.wait_for_timeout(1500)
    check('bus ride starts and the fare is paid', snap(page)['riding'] == 'bus' and snap(page)['cash'] < cash0)
    page.screenshot(path=f'{OUT}/16f-bus.png')
    for _ in range(60):
        if snap(page)['riding'] is None: break
        page.wait_for_timeout(1000)
    pp = snap(page)['player']
    check('bus drops you at the next stop', snap(page)['riding'] is None and math.hypot(pp['x'] + 62, pp['z'] - 22) < 6, f"{pp['x']:.1f},{pp['z']:.1f}")
    page.keyboard.press('t'); page.wait_for_selector('.phone'); page.click('[data-app="rides"]'); page.wait_for_timeout(300)
    page.click('[data-ride="cinema"]'); page.wait_for_timeout(1500)
    check('call an auto-rickshaw from the phone', snap(page)['riding'] == 'auto')
    page.screenshot(path=f'{OUT}/16g-rickshaw.png')
    for _ in range(60):
        if snap(page)['riding'] is None: break
        page.wait_for_timeout(1000)
    check('rickshaw meter fare paid on arrival', page.evaluate("window.__finworld.fin.ledger.some(e => e.type === 'travel' && /Auto-rickshaw/.test(e.name))"))
    lane = page.evaluate("""(async () => { const g = window.__finworld, R = [-325,-275,-225,-175,-125,-75,-25,25,75,125,175,225,275,325]; let ok = 0, bad = 0;
        for (let s = 0; s < 16; s++) { await new Promise(r => setTimeout(r, 250));
          for (const c of g.traffic.cars) { const fx = Math.sin(c.heading), fz = Math.cos(c.heading); let lat = null;
            if (Math.abs(fz) > 0.95) { const rx = R.reduce((a, b) => Math.abs(b - c.pos.x) < Math.abs(a - c.pos.x) ? b : a); const o = c.pos.x - rx; if (Math.abs(o) < 4) lat = fz < 0 ? -o : o; }
            else if (Math.abs(fx) > 0.95) { const rz = R.reduce((a, b) => Math.abs(b - c.pos.z) < Math.abs(a - c.pos.z) ? b : a); const o = c.pos.z - rz; if (Math.abs(o) < 4) lat = fx > 0 ? -o : o; }
            if (lat === null) continue; if (lat > 0.5) ok++; else if (lat < -0.5) bad++; } }
        return [ok, bad]; })()""")
    check('every vehicle keeps to the left lane', lane[0] > 50 and lane[1] == 0, f'left {lane[0]}, wrong side {lane[1]}')

    # Save + restore including finance
    page.evaluate('window.__finworld._persist({ immediate: true }); window.__finworld._saveFinance(true)')
    page.wait_for_timeout(800)
    led = snap(page)['ledger']
    page.reload()
    page.wait_for_selector('text=Play now'); page.click('text=Play now')
    page.wait_for_function('window.__finworld', timeout=40000); page.wait_for_timeout(1200)
    r = snap(page)
    check('finance restored after reload (same ledger, no second welcome)', r['ledger'] == led and not page.is_visible('[data-go]'), f"ledger {led} -> {r['ledger']}")
    check('every launch starts at home', r['inside'] == 'home')
    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(400)
    check('avatar, wardrobe and garage restored', page.evaluate("window.__finworld.car.catalogId") == 'volt' and page.evaluate("window.__finworld.state.avatar.hairStyle") == 'long' and len(page.evaluate("window.__finworld.fin.wardrobe")) == 2, page.evaluate('window.__finworld.car.catalogId'))
    # night view
    page.evaluate('window.__finworld.state.clockHour = 20.5; window.__finworld.clock.t = 0; window.__finworld.player.place(-30, 22, 2.4); window.__finworld.cam.snapBehind(2.4); window.__finworld.cam.pitch = 0.25;')
    page.wait_for_timeout(1500)
    page.screenshot(path=f'{OUT}/12-night.png')
    page.keyboard.press('m'); page.wait_for_selector('.map-wrap'); page.wait_for_timeout(300)
    page.screenshot(path=f'{OUT}/13-map.png')
    page.keyboard.press('Escape'); page.wait_for_timeout(250)
    # ---- round 10: compact city, mall, cinema, hospital, school, gym, restaurant, metro and signals
    page.evaluate('window.__finworld.state.clockHour = 11; window.__finworld.clock.t = 0;')
    check('map is 5 x 3 blocks with Bank, Tower and Exchange in the middle row', page.evaluate('window.__finworld.nav.nodes.length') == 24 and page.evaluate("(() => { const d = window.__finworld.city.doors; const b = (id) => d.find(x => x.building && x.building.id === id).building; return b('bank').z === 0 && b('stock-exchange').z === 0 && Math.abs(b('accofintra-hq').z) < 10; })()"))
    go_door(page, 'cinema'); page.keyboard.press('e'); page.wait_for_timeout(700)
    check('walk into Cineplex', snap(page)['inside'] == 'cinema')
    counter(page, 'cinema', 'cine-tickets')
    c0 = snap(page)['cash']; page.click('[data-t="sip:0"]'); page.wait_for_timeout(300)
    check('Money Shorts IMAX ticket is free', abs(c0 - snap(page)['cash']) < 0.01)
    close_panel(page)
    page.screenshot(path=f'{OUT}/30-cinema-lobby.png')
    page.evaluate("(() => { const g = window.__finworld; const s = g.inside.screenDoors.sip; g.player.place(s.x, s.z, 0); })()"); page.wait_for_timeout(300)
    page.keyboard.press('e'); page.wait_for_timeout(1200)
    check('ticket opens Screen 1 IMAX', snap(page)['inside'] == 'theatre:sip')
    page.evaluate("(() => { const g = window.__finworld; g.player.place(3.2, 9.0, Math.PI); })()"); page.wait_for_timeout(300)
    page.keyboard.press('e'); page.wait_for_timeout(500)
    check('sit in any seat, first-person view', page.evaluate('!!window.__finworld.theatreSeat && window.__finworld.cam.firstPerson > 0'))
    page.evaluate("document.querySelector('[data-play]')?.click()"); page.wait_for_timeout(2500)
    check('The Power of SIP plays on the IMAX screen', page.evaluate("(() => { const v = window.__finworld.interiors['theatre:sip'].video; return !!v && v.currentTime > 0.5; })()"))
    page.screenshot(path=f'{OUT}/31-imax-sip.png')
    page.keyboard.press('e'); page.wait_for_timeout(300)
    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(500)
    check('leave the screen back into the lobby, film paused', snap(page)['inside'] == 'cinema' and page.evaluate("window.__finworld.interiors['theatre:sip'].video.paused"))
    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(300)
    for bid, txt in [('school', 'Diploma in Financial Planning')]:
        go_door(page, bid); page.keyboard.press('e'); page.wait_for_selector('.panel', timeout=4000); page.wait_for_timeout(300)
        if bid == 'gym': page.click('[data-plan="monthly"]'); page.wait_for_timeout(300)
        check(f'{bid} service works', page.is_visible(f'text={txt}'))
        close_panel(page)
    # metro: walk in, buy a token, tap in, wait for the train, ride, tap out, walk out
    page.evaluate("(() => { const g = window.__finworld; const d = g.city.doors.find(d => d.type === 'metro' && d.station.id === 'm-west'); g.player.place(d.x, d.z, d.face); })()")
    page.wait_for_timeout(400); page.keyboard.press('e'); page.wait_for_timeout(800)
    check('walk into West End metro station', snap(page)['inside'] == 'metro:m-west')
    def mspot(act):
        page.evaluate(f"(() => {{ const g = window.__finworld; g.panels.close(); g.dialogue.close(); g._setOverlay(false); const s = g.inside.spots.find(s => s.act === '{act}' || s.kind === '{act}'); g.player.place(s.x, s.z, 0); }})()"); page.wait_for_timeout(300)
    mspot('tapin'); page.keyboard.press('e'); page.wait_for_timeout(400)
    check('gates stay shut without a ticket', snap(page)['player']['z'] > 1)
    mspot('ticket'); page.keyboard.press('e'); page.wait_for_selector('.panel', timeout=4000)
    ptxt = page.inner_text('.panel')
    check('ticket counter sells tokens and the smart card', 'Token to Stock Exchange' in ptxt and 'Smart card' in ptxt)
    c0 = snap(page)['cash']; page.click('text=Token to Stock Exchange'); page.wait_for_timeout(400)
    check('token bought from the wallet', abs(snap(page)['cash'] - (c0 - 30)) < 0.01 and page.evaluate('window.__finworld.metro.token.to') == 'm-tower')
    mspot('tapin'); page.keyboard.press('e'); page.wait_for_timeout(500)
    check('tap in opens the gates onto the platform side', snap(page)['player']['z'] < 1 and page.evaluate('!!window.__finworld.metro.trip'))
    page.evaluate("(() => { const g = window.__finworld; g.player.place(0, -8.4, Math.PI); g.inside.train.state = 'away'; g.inside.train.t = 2; })()")
    page.wait_for_function("window.__finworld.inside.canBoard()", timeout=30000)
    page.screenshot(path=f'{OUT}/33-metro-platform.png')
    check('train arrives and opens its doors after the countdown', True)
    page.evaluate("(() => { const g = window.__finworld; const s = g.inside.spots.find(s => s.act === 'board'); g.player.place(s.x, s.z, Math.PI); })()"); page.wait_for_timeout(200)
    page.keyboard.press('e'); page.wait_for_selector('.metro-ride.on', timeout=4000)
    page.screenshot(path=f'{OUT}/34-metro-ride.png')
    for _ in range(6):
        page.evaluate("document.querySelector('.metro-ride.on [data-skip]')?.click()"); page.wait_for_timeout(900)
    page.wait_for_function("window.__finworld.inside && window.__finworld.inside.key === 'metro:m-tower' && !document.querySelector('.metro-ride.on')", timeout=20000)
    check('ride ends on the Stock Exchange platform', snap(page)['inside'] == 'metro:m-tower')
    mspot('tapout'); page.keyboard.press('e'); page.wait_for_timeout(500)
    check('tap out collects the token', page.evaluate('!window.__finworld.metro.trip && !window.__finworld.metro.token') and snap(page)['player']['z'] > 1)
    mspot('exit'); page.keyboard.press('e'); page.wait_for_timeout(500)
    pz = snap(page)['player']
    check('walk out at the Stock Exchange station entrance', snap(page)['inside'] is None and abs(pz['x'] - 66) < 5, f"{pz}")
    # cabins and the AI chat
    page.evaluate('window.__finworld.state.clockHour = 11; window.__finworld.clock.t = 0;')
    counter(page, 'bank', 'analyst-cabin')
    ptxt = page.inner_text('.panel')
    check("Ujwal's cabin in the bank serves research", 'Financial Analyst' in ptxt and 'Ujwal' in ptxt, ptxt[:120])
    close_panel(page)
    counter(page, 'bank', 'bank-manager')
    check("Praney's cabin in the bank", 'Praney' in page.inner_text('.panel'))
    close_panel(page)
    counter(page, 'tower', 'parth-cabin')
    check("Parth's cabin opens the AI chat", page.is_visible('.aichat'))
    page.screenshot(path=f'{OUT}/35-parth-cabin.png')
    close_panel(page)
    counter(page, 'tower', 'aanya-cabin')
    check("Aanya's cabin in the tower", 'Aanya' in page.inner_text('.panel'))
    close_panel(page)
    page.evaluate('window.__finworld.exitInterior()'); page.wait_for_timeout(300)
    stopped = page.evaluate("(() => { const g = window.__finworld; return g.traffic.cars.filter(c => c.atSignal).length; })()")
    page.wait_for_timeout(6000)
    stopped = max(stopped, page.evaluate("window.__finworld.traffic.cars.filter(c => c.atSignal).length"))
    check('cars stop at red signals', stopped > 0, f'{stopped} waiting')
    page.evaluate(f"(() => {{ const g = window.__finworld; g.player.place(55, -20, Math.PI); g.cam.snapBehind(Math.PI + 0.4); g.cam.pitch = 0.2; }})()"); page.wait_for_timeout(1500)
    page.screenshot(path=f'{OUT}/32-metro.png')
    ctx.close()

    # ------------------------------------------------------------------ mobile
    m = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
    mp = m.new_page()
    mp.on('pageerror', lambda e: errors.append(f'mobile pageerror: {e}'))
    start(mp)
    mp.screenshot(path=f'{OUT}/20-mobile-welcome.png')
    mp.click('[data-go]'); mp.wait_for_timeout(800); mp.evaluate("document.querySelector('[data-demo-skip]')?.click()"); mp.wait_for_timeout(900)
    check('mobile defaults to Low graphics', mp.evaluate('window.__finworld.state.settings.graphics') == 'low')
    s0 = snap(mp)
    cdp = m.new_cdp_session(mp)
    def touch(t, pts): cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    touch('touchStart', [(90, 720)])
    for k in range(1, 8): touch('touchMove', [(90, 720 - k * 7)]); mp.wait_for_timeout(30)
    mp.wait_for_timeout(1500); touch('touchEnd', [])
    s1 = snap(mp)
    check('full-screen button on phones only', mp.is_visible('[data-fs]'))
    boxes = mp.evaluate("[...document.querySelectorAll('.tbtn')].map(b => { const r = b.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })")
    gap_ok = all(not (a[0] < b[2] + 8 and b[0] < a[2] + 8 and a[1] < b[3] + 8 and b[1] < a[3] + 8) for i, a in enumerate(boxes) for b in boxes[i+1:])
    check('touch buttons are spaced apart (no overlap)', gap_ok, json.dumps(boxes))
    def rect(sel): return mp.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }})()")
    hud_boxes = [b for b in [rect('.tutorial'), rect('.minimap'), rect('.hud-wallet'), rect('.hud-clock'), rect('[data-menu]')] if b]
    hud_ok = all(not (a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]) for i, a in enumerate(hud_boxes) for b in hud_boxes[i+1:])
    check('phone HUD pieces do not overlap', hud_ok, json.dumps(hud_boxes))
    check('virtual joystick moves player', math.hypot(s1['player']['x'] - s0['player']['x'], s1['player']['z'] - s0['player']['z']) > 1.5)
    y0 = mp.evaluate('window.__finworld.cam.yaw')
    touch('touchStart', [(300, 400)])
    for k in range(1, 8): touch('touchMove', [(300 - k * 12, 400)]); mp.wait_for_timeout(20)
    touch('touchEnd', [])
    check('touch drag rotates camera', abs(mp.evaluate('window.__finworld.cam.yaw') - y0) > 0.3)
    mp.screenshot(path=f'{OUT}/21-mobile-play.png')
    go_door(mp, 'stock-exchange')
    mp.tap('[data-a="interact"]'); mp.wait_for_timeout(600)
    check('ENTER button walks into the Exchange on touch', snap(mp)['inside'] == 'exchange')
    mp.evaluate("(() => { const g = window.__finworld; g.state.clockHour = 11; g.clock.t = 0; const s = g.inside.spots.find(s => s.kind === 'counter'); g.player.place(s.x, s.z, s.counter.face); })()"); mp.wait_for_timeout(400)
    mp.tap('[data-a="interact"]'); mp.wait_for_selector('.panel'); mp.wait_for_timeout(400)
    mp.screenshot(path=f'{OUT}/22-mobile-exchange.png')
    mp.tap('[data-buy]'); mp.wait_for_timeout(200)
    check('trade from phone', snap(mp)['cash'] < 1000000 or mp.evaluate('(window.__finworld.fin.amo || []).length') > 0)
    mp.tap('.close-x'); mp.wait_for_timeout(200)
    mp.evaluate('window.__finworld.exitInterior()'); mp.wait_for_timeout(200)
    mp.tap('[data-portfolio]'); mp.wait_for_selector('text=My Portfolio'); mp.wait_for_timeout(300)
    mp.screenshot(path=f'{OUT}/23-mobile-portfolio.png')
    check('no horizontal overflow on 390px', not mp.evaluate('document.documentElement.scrollWidth > window.innerWidth'))
    mp.tap('.close-x'); mp.wait_for_timeout(200)
    mp.evaluate("""(() => { const g = window.__finworld; const n = g.npcs.byId('retail-investor'); g.player.place(n.pos.x + 1.4, n.pos.z, -Math.PI/2); })()""")
    mp.wait_for_timeout(300); mp.tap('[data-a="interact"]'); mp.wait_for_selector('.dlg'); mp.wait_for_timeout(200)
    mp.screenshot(path=f'{OUT}/24-mobile-agent.png')
    check('helper agent dialogue on phone', mp.is_visible('.dlg-ask'))
    mp.tap('.dlg .close-x'); mp.wait_for_timeout(200)
    mp.tap('[data-phone]'); mp.wait_for_selector('.phone'); mp.wait_for_timeout(300)
    mp.screenshot(path=f'{OUT}/26-mobile-phone.png')
    check('phone opens on mobile', mp.is_visible('text=Contacts'))
    mp.tap('.phone .close-x'); mp.wait_for_timeout(200)
    mp.evaluate("(() => { const g = window.__finworld; g.player.place(0, 14, Math.PI); })()")
    mp.tap('.dlg .close-x') if mp.is_visible('.dlg') else None
    mp.wait_for_timeout(200)
    mp.evaluate("(() => { const g = window.__finworld; g.car.pos.x = 23.5; g.car.pos.z = 40; g.car.heading = 0; g.car._sync(); g.player.place(21.2, 40, 0); })()")
    mp.wait_for_timeout(300)
    check('DRIVE button on phone', mp.inner_text('[data-a="interact"]') == 'DRIVE')
    mp.tap('[data-a="interact"]'); mp.wait_for_timeout(300)
    p0 = snap(mp)['myCar']
    touch('touchStart', [(90, 720)])
    for k in range(1, 8): touch('touchMove', [(90, 720 - k * 7)]); mp.wait_for_timeout(30)
    mp.wait_for_timeout(2000); touch('touchEnd', [])
    p1 = snap(mp)['myCar']
    check('joystick drives the car on phone', p1['driving'] and math.hypot(p1['x'] - p0['x'], p1['z'] - p0['z']) > 5)
    mp.screenshot(path=f'{OUT}/25-mobile-driving.png')
    m.close()
    browser.close()

print('\nERRORS:', *errors[:20], sep='\n  ') if errors else print('\nNo page errors.')
failed = [r for r in results if not r[1]]
print(f'\n{len(results) - len(failed)}/{len(results)} checks passed')
sys.exit(1 if failed or any('pageerror' in e for e in errors) else 0)
