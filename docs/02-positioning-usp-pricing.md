# 02 — Positioning, USP and pricing

**Market: global** (primary: US, UK, Canada, Australia, Ireland/EU, Gulf). The founder is based in Pakistan and receives payouts there ([06](06-payments-pakistan.md)).

## 1. Name: xlai

- **Brand:** `xlai` (lowercase in the logo). Say it as "ex-el-A-I". It reads as *XL (Excel) + AI*.
- **Availability check (7 Nov 2026):** no existing product called "xlai" was found. The bare domains `xlai.com`, `xlai.ai`, `xlai.app`, `xlai.io` and `xlai.live` are already registered. `getxlai.com`, `usexlai.com`, `xlai.co` and `xlai.dev` had no DNS records, so they're probably available. Confirm at a registrar.
- **Plan:** primary domain **getxlai.com**. Public calculators live at `getxlai.com/c/<slug>` (later `<slug>.getxlai.com` and customers' own domains).
- **To do before launch:** trademark search (USPTO, UK IPO, EUIPO) in class 42 (SaaS); grab the social handles.
- **The "AI" in the name.** The MVP has no AI. The maths is always the Excel formulas, computed by a deterministic engine. AI arrives later as **xlai Assist**, opt-in helpers that never touch the numbers (§6). Marketing line: **"AI helps with the wording. The maths is always your Excel."**

## 2. Positioning statement

> For **professionals and small-business owners (mostly 45+) who rely on an Excel calculator they built or inherited**, **xlai** turns that file into a **live, shareable web calculator with saved records, in minutes**. Unlike SpreadsheetWeb-style builders, AI app builders or freelancers, xlai **needs no setup or coding, proves its answers match Excel, and comes with real human help.**

**Taglines to test**
- "Your Excel calculator, now a website."
- "Same answers as your Excel. Now on any phone."
- "Upload. Check. Share."

## 3. USP: the three pillars

| Pillar | What it means in the product | Why competitors can't easily copy it |
|---|---|---|
| **1. No building** | Upload, then answer 3 plain questions ("Is this the title?", "Are these the boxes people fill in?", "Are these the answers?"). Inputs and outputs are detected automatically using deterministic rules ([08 §4](08-architecture.md)). Click-to-fix if detection is unsure | Leaders sell a *designer*. Their UI and docs are built around it |
| **2. Proven same answers** | A **Match Check** runs on every upload: we recompute the workbook and compare every formula result with the values Excel saved in the file. The owner sees "✔ 142 of 142 results match your Excel". Mismatches are listed in plain words | AI builders rewrite logic, so they can't prove this. Freelancers don't |
| **3. Made for older owners, with human help** | 18px+ text, high contrast, big "Calculate" button, plain words (no "cells", "inputs" or "ranges"); **chat, email and a bookable 15-minute setup call**; **free done-for-you setup for the first file**; every calculation saved with a client name; print-friendly results | It's a positioning and service choice, not a feature. Generalist tools serve younger, technical builders |

**Supporting differentiators:** formulas stay private (calculation runs on our server, so visitors never see the sheet); re-upload a new version of your Excel and the link stays the same; prices shown in the visitor's currency through Paddle.

## 4. Free trial (as requested) and pricing (hypotheses to test)

**Trial = "see it live before you pay"**
1. Upload your file. No card needed (email sign-in only).
2. Your calculator appears at a real preview link with a "Preview" ribbon, along with the Match Check report.
3. You can run **3 test calculations** to confirm it works *(decision pending; alternative: view-only)*.
4. To **use it** — public link, unlimited calculations, saved records — pick a plan. The preview is kept 14 days.

| | **Starter** | **Pro** | **Business** *(post-MVP)* |
|---|---|---|---|
| Monthly | **$15/mo** | **$39/mo** | $99/mo |
| Annual (default) | **$144/yr** (= $12/mo) | **$372/yr** (= $31/mo) | $948/yr |
| Live calculators | 1 | 5 | 20 |
| Calculations / month | 500 | 5,000 | 25,000 |
| Saved records | ✔ (12 months) | ✔ (unlimited) | ✔ |
| Print results | ✔ | ✔ | ✔ |
| Re-upload new version | ✔ | ✔ | ✔ |
| Remove "Made with xlai" | — | ✔ | ✔ |
| Your logo & colour | — | ✔ | ✔ |
| Password-protect | — | ✔ | ✔ |
| Download records (CSV) | — | ✔ | ✔ |
| Custom domain, team logins, API | — | — | ✔ |

Paddle shows these in local currency (GBP, EUR, AUD, CAD and others) through localised prices.

**Add-on:** *Done-for-you setup*, **$99 per file**. We tidy the sheet, write labels and help text, and test it. **Free for the first file during launch.** This is how we learn what real files look like.

**Why these numbers**
- Starter ($12–15) undercuts the cheapest paid Excel-import plan (SpreadsheetWeb Basic, $30/mo for 5 apps) for the common "I have one calculator" case. Pro ($31–39) is close to it but adds branding, records export and human setup.
- $144/yr vs $200–400 for a one-off freelancer build with no hosting is an easy comparison.
- Annual is the default toggle: older buyers prefer paying once a year, and Paddle's per-transaction fee is a smaller share of an annual payment.

## 5. Go-to-market (global, older, non-technical)

These users aren't on Product Hunt. Go where they already are.

1. **Free "Can my Excel go online?" checker** as a lead magnet. Upload → preflight + Match Check report, emailed. It reuses the MVP pipeline and is shareable and SEO-friendly.
2. **Done-for-you as the funnel.** List an "I'll turn your Excel into a web calculator" gig on Fiverr/Upwork (global buyers), deliver it on xlai, and convert the buyer to a hosting subscription.
3. **Vertical SEO landing pages**, e.g. "Turn your insurance quote spreadsheet into a website calculator", "Mortgage calculator from your Excel", "Construction estimate calculator online", "ROI calculator for your website".
4. **YouTube tutorials.** "Turn your Excel into a website calculator in 5 minutes", plus one per vertical.
5. **Communities:** r/excel, MrExcel forum, LinkedIn, Facebook groups for insurance agents, financial advisors, realtors, contractors and accountants (US/UK/AU). Helpful posts, not spam.
6. **Partners:** Excel trainers and YouTubers, bookkeepers/accountants, website agencies for advisors and realtors (20–30% recurring affiliate).
7. **Google Ads** on high-intent terms ("excel to web calculator", "put excel calculator on website"). Start small; measure cost per paid customer.
8. **B2B2C:** insurance agencies/IMOs, franchise networks, professional associations that give one calculator to many members.
9. *(Optional, careful)* **AppSumo-style lifetime deal** for early cash and reviews. Cap the number of codes, because lifetime deals bring support load.

**Support across time zones** (founder in Pakistan, UTC+5): a 2 pm–midnight PKT window covers the full UK/EU day and the US morning to early afternoon. Async email and chat with a < 12 h reply target, bookable calls (Cal.com), and WhatsApp for customers who prefer it (UK, EU, Gulf, South Asia).

## 6. AI later: "xlai Assist" (stubbed, not in the MVP)

The MVP ships a no-op `Assist` interface in code so it can be added without refactoring ([08 §8](08-architecture.md)). Candidate features, all opt-in and all approved by the owner before going live:

- Suggest friendlier labels and help text ("Int Rt %" → "Interest rate (%)").
- Translate labels (Spanish, French, Arabic, …).
- Explain a result in plain words for the end user.
- Help on messy sheets where the rules can't tell the inputs apart. AI suggests; the owner confirms.

**Hard rule:** Assist never creates, edits or evaluates formulas. Numbers always come from the workbook through the deterministic engine.
