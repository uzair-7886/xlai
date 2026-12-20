# 06 — Payments: selling globally while based in Pakistan

**Situation:** customers are global and pay in USD/GBP/EUR/etc. The founder is in Pakistan and must receive the money into a Pakistani account.

Research date: 7 Nov 2026. Payment providers change country support often. **Confirm Pakistan payouts with the provider in writing before integrating.** This isn't tax or legal advice; use a Pakistani tax advisor for §6.

## 1. Constraints

- **Stripe:** does not onboard Pakistan-registered businesses ([aggregator](https://agentaos.ai/answers/which-merchant-of-record-pays-out-to-my-country), [IncorpUK](https://incorpuk.com/blog/open-stripe-account-in-pakistan/)). Possible later through a US LLC (Stripe Atlas), but that adds US tax filings and annual cost.
- **PayPal (as the seller):** Pakistan isn't on PayPal's country list ([Lilach Bullock](https://www.lilachbullock.com/lemon-squeezy-in-pakistan/)). Buyers can still pay with PayPal *through* a merchant of record like Paddle.
- **Selling globally means global sales tax:** EU/UK VAT, US state sales tax, Australian GST and so on. A **merchant of record (MoR)** is the legal seller to the customer and handles all of it. For a solo founder in Pakistan this is the deciding factor.
- **Good news:** in April 2026 the SBP issued circulars that simplified freelancer foreign receipts, including ending per-transaction Form R ([Profit](https://profit.pakistantoday.com.pk/2026/04/30/we-can-almost-solve-freelancer-payments-in-pakistan-all-we-need-is-one-ambitious-ceo)).

## 2. Options compared (MoR platforms)

| Provider | Pakistan seller? | Fees (headline) | Notes |
|---|---|---|---|
| **Paddle Billing** ✅ | **Yes.** Pakistan is in Paddle's supported-country list; listed for software sellers ([Paddle countries API](https://developer.paddle.com/api-reference/countries/list-countries), [aggregator](https://agentaos.ai/answers/which-merchant-of-record-pays-out-to-my-country)) | 5% + $0.50 ([comparison](https://dev.to/panchei/ten-100-sales-on-7-merchants-of-record-what-actually-reaches-your-bank-oct-2026-53e6)) | Handles VAT and sales tax worldwide. Buyers pay by card, PayPal, Apple Pay or Google Pay; localised prices. Payouts by wire or Payoneer (third-party sources). **Software-only**, which fits us. Sole traders skip business verification but still go through domain review + ID check ([Paddle help](https://www.paddle.com/help/start/account-verification/what-is-business-verification)). Official **Next.js + Supabase starter kit** ([04 §5](04-open-source.md)) |
| Lemon Squeezy | Pakistan on its bank-payout list (third-party) | 5% + $0.50, +1.5% international, +0.5% subscriptions. Payout 1% outside the US, $50 minimum | **Being folded into Stripe Managed Payments** ([LS 2026 update](https://www.lemonsqueezy.com/blog/2026-update)). Don't start a new build on it |
| Polar | Listed "Yes" by one aggregator (via Stripe Connect Express) | 5% + $0.50 (+1.5% international) | Conflicts with Stripe's Pakistan status. **Verify before relying on it** |
| Dodo Payments | **Conflicting:** one source says Pakistan isn't accepted | 4% + $0.40 (+1.5% international, +0.5% subscriptions) | Cheapest headline. Verify |
| Creem | "Limited" (personal accounts only) | 3.9% + $0.40 | Verify |
| Gumroad | Yes | 10% + $0.50 | Too expensive, not built for SaaS |

## 3. Recommendation

| Phase | Choice |
|---|---|
| **MVP** | **Paddle Billing**: overlay checkout and webhooks from the starter kit; USD base prices with localised prices for GBP/EUR/AUD/CAD |
| **Fallback** if Paddle declines or delays | Polar or Dodo, **after written confirmation of Pakistan payouts**; or Stripe Managed Payments if it opens to Pakistan |
| **Later, at scale** (≈ $10k+ MRR) | Consider a US LLC + Stripe (lower fees, but you handle tax via Stripe Tax, plus US filings). Decide with an accountant |

**Architecture rule:** billing sits behind a `BillingProvider` interface. **Our `subscriptions` table is the single source of truth** for what a user can do; webhooks update it, and the app only ever checks our table. Changing provider changes no product code.

## 4. Money flow

```
Customer (US/UK/EU/…) ──card/PayPal/Apple Pay──► Paddle (merchant of record; collects & remits VAT/sales tax)
                                                     │  monthly payout (net of 5% + $0.50 and tax)
                                                     ▼
                       Wire (SWIFT) to your Pakistani bank USD/FCY account   — or —   Payoneer → PKR/USD
                                                     │
                                                     ▼
                       Bank issues proceeds certificate (PRC) → IT export income (PSEB rate, §6)
```

Fee illustration: $144 annual Starter → Paddle keeps about $7.70 (5.3%); a $15 monthly payment → about $1.25 (8.3%). This is why **annual is the default**.

## 5. Paddle setup checklist (start in week 0, since approval takes time)

- [ ] Live site at **getxlai.com** with pricing, product description, **Terms, Privacy Policy and Refund Policy** naming Paddle as merchant of record.
- [ ] Sign up as **individual/sole trader**, or as a business if you register one (sole proprietorship + NTN, or SECP company).
- [ ] Domain review → identity verification.
- [ ] Payout method: **SWIFT wire to a Pakistani bank USD (foreign-currency) account** (preferred, since it creates a clean export-proceeds trail) or Payoneer. Confirm the minimum payout and fees with Paddle.
- [ ] Products and prices: Starter and Pro × monthly/annual (USD base) + localised price overrides; "Done-for-you setup" as a one-time product. Mirror everything in **sandbox**.
- [ ] Webhooks: `subscription.created/updated/canceled/past_due`, `transaction.completed`, pointing at `/api/webhooks/paddle`.
- [ ] Customer portal link for invoices, payment method and cancellation.
- [ ] Refund policy: 14-day no-questions refund on the first payment. It builds trust with older buyers and Paddle expects a clear policy.

## 6. Pakistan tax and compliance pointers (verify with an advisor)

- **All revenue is IT/software export.** With **PSEB registration**, export proceeds are taxed at a **0.25% final tax**, reportedly extended to **30 June 2029** in Budget 2026-27; unregistered exporters pay about 1%. **At least 80% of export proceeds must come in through banking channels**, and you need to stay on the **Active Taxpayer List** ([guide](https://www.toolsfluent.com/blog/freelancer-tax-pakistan-2026-guide), [guide 2](https://cssprep.com.pk/freelancer-income-tax-pakistan/)). These are secondary sources, so confirm in the Finance Act and with FBR/PSEB.
- Keep Paddle payout statements, bank PRCs and invoices for each payout.
- **Customer-side tax (VAT, GST, US sales tax) is handled by Paddle** as merchant of record. You don't register for VAT in the EU/UK.

## 7. Data-protection basics for a global customer base

- Host in **US-East** (Supabase + Vercel) by default; offer EU hosting later if EU demand appears.
- Sign the **DPAs** with Supabase, Vercel, Resend and PostHog (they offer standard ones). List them as subprocessors in the privacy policy.
- **GDPR/UK GDPR:** the owner is the *controller* of their visitors' saved records and xlai is the *processor*. Publish a simple DPA template for owners. Use cookie consent for analytics on EU/UK traffic. Data export and deletion are buttons in the dashboard.
