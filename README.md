<div align="center">

# 🏙️ Origin by AccoFinTra

### Enter the World of Finance

An interactive 3D financial city that runs in any modern browser on Windows, Mac, Android, iPhone and tablets.

<a href="https://parthmojidra.github.io/origin-game/">
  <img src="https://img.shields.io/badge/▶%20PLAY%20ORIGIN%20GAME-Click%20to%20start-2ea44f?style=for-the-badge&logoColor=white" alt="Play Origin Game" height="48">
</a>

**[parthmojidra.github.io/origin-game](https://parthmojidra.github.io/origin-game/)**

No download · No login · Works on phone and PC · Progress saves in your browser

</div>

> [!NOTE]
> Origin is an educational simulation. All money in it is virtual and every price is simulated. Nothing in it is financial advice.

---

## 📑 Contents

- [How to play](#-how-to-play)
- [Controls](#-controls)
- [The city](#-the-city)
- [What you can do](#-what-you-can-do)
- [Run it offline](#-run-it-offline)
- [For developers](#-for-developers)
- [Accounts (optional)](#-accounts-optional)
- [Data honesty](#-data-honesty)

---

## 🎮 How to play

1. Open **[the game](https://parthmojidra.github.io/origin-game/)** in any browser.
2. You spawn at **AccoFinTra Tower**, in the centre of the city, where Parth and Aanya greet you.
3. Walk into buildings, visit the counters, open accounts, get a job, invest and build your net worth.

## ⌨️ Controls

| Action | PC | Phone / tablet |
|---|---|---|
| Look around | Click once, then move the mouse | Drag on the right side of the screen |
| Move | `W` `A` `S` `D` (hold `Shift` to run) | Left joystick |
| Interact / talk | `E` | **TALK** button |
| Phone | `↑` or `T` | On-screen buttons |
| Back | `↓` or `Backspace` | On-screen buttons |
| Portfolio | `P` | On-screen buttons |
| Map | `M` | On-screen buttons |
| Free the cursor | `Esc` | n/a |

Driving: `W`/`S` to drive and reverse, `A`/`D` to steer, `Space` to brake, `E` to get out. On touch, use the joystick plus the BRAKE and EXIT buttons.

## 🗺️ The city

A **13 × 13 block city** (about 660 m across) with a business district, two lakes, a stadium, homes, parks and a bazaar. Every landmark has its own design:

- 🏢 **AccoFinTra Tower**: glass tower with its logo, where you spawn
- 📈 **Stock Exchange**: a tall tower with a bronze bull (inspired by Mumbai's historic exchange building)
- 🏛️ **Origin Bank**: a classical domed bank
- 🚗 **Car showroom**: glass showroom
- 👔 **Fashion boutique** with mannequins
- 🛒 **Supermarket** with parking
- ⛽ **Petrol and EV station**
- 🏠 **Your own house** with a garage

### Walk-in interiors

| Building | Inside |
|---|---|
| **AccoFinTra Tower** | 16 counters: funds, SIPs, bonds and derivatives, gold, research and IPOs, small savings, insurance, retirement, tax, property, jobs, credit bureau, FinTech and cyber safety, the academy, calculators, investor relations |
| **Origin Bank** | Accounts and cards, deposits, loans, the manager |
| **Stock Exchange** | Share trading, ETFs, listings and IPOs, a giant index board and ticker ribbon |
| **Your home** | Laptop, wardrobe, bed, TV, garage |

Counters have token numbers and staff. **21 named agents**, led by Parth with Aanya, serve at their counters from 9 am to 6 pm and walk the city after hours; a desk team covers the rest of the day.

### Getting around

- 🚦 Traffic keeps left
- 🚌 City buses stop at 7 shelters (₹10 to ₹30)
- 🛺 Call an auto-rickshaw from your phone (meter fare)

## 💼 What you can do

- **Trade shares** during market hours (9:15 am to 3:30 pm on weekdays, after-market orders otherwise), with realistic charges: brokerage, STT, exchange and SEBI fees, stamp duty, GST and DP
- **Apply for IPOs**: every IPO is a newly invented fictional company
- **Work** a job and earn a salary
- **Borrow and build credit**: credit card and credit score
- **Invest** in bonds, gold, mutual funds, SIPs, property and REITs
- **Paper-trade F&O** (futures and options)
- **Insure** yourself and face life events
- **File your taxes**
- **Own vehicles** that need fuel, and buy clothes

## 📦 Run it offline

`dist/index.html` is the whole game in **one file**. Double-click it, or send it to a phone and open it in the browser. No server, no login, no internet needed.

To host your own copy, upload that file to any free static host (GitHub Pages, Netlify, Cloudflare Pages, Vercel). See [HOSTING.md](HOSTING.md).

## 🛠️ For developers

Requires **Node.js 20 or newer**.

```bash
npm install
npm run dev          # http://localhost:5173 (reachable from your phone on the same Wi-Fi)
npm test             # 86 unit tests: maths, finance and life engine, tax, collision, navigation, agents, saving
npm run build        # produces the single-file dist/index.html
python3 tests/playtest.py file://$PWD/dist/index.html ./shots   # headless browser playtest (needs Playwright)
```

### Name the NPCs

Open `src/data/npcNames.js`, type a name between the quotes for each character, then run `npm run build`. Empty names show the role title.

## 🔐 Accounts (optional)

Guest play needs nothing. Supabase accounts can be switched on for cross-device saving:

1. Run `supabase/schema.sql` in a free Supabase project.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to `.env.local`.

Guest play stays available. Public sign-ups need a custom SMTP provider, because Supabase's built-in mailer only sends to your own team.

## ✅ Data honesty

- Companies, funds, ETFs, prices and news are **fictional** and labelled as such.
- Government scheme rates are the ones notified for Oct–Dec 2026 (PPF 7.1%, NSC 7.7%, SCSS 8.2%, SSY 8.2%), and the EPF rate is the FY 2025-26 rate (8.25%). They are held constant inside the simulation.
- Origin Bank's FD, RD and loan rates are illustrative.

---

<div align="center">

**[▶ Play Origin Game](https://parthmojidra.github.io/origin-game/)**

Made by Parth · AccoFinTra

</div>
