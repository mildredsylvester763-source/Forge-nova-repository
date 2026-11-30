# Generated Integrations & Feature Backlog — Batch 1

Numbering continues from the end of the original feature catalog (which ran to ~#205). These are new, not already in the spec and not already coded. Each one needing an external account/API key is listed as code-only on our side — the engineering gets built regardless; the live key is supplied later by the owner, or is a BYOK field the end user fills in themselves. Nothing here is built yet; this is the planning list before we start Phase 3 (unimplemented + generated features).

## A. Developer & GitHub (206–220)
206. GitHub repo connector — auto-creates a private repo per generated digital product, with CI scaffolding
207. GitHub Actions template marketplace — one-click CI/CD pipelines for dev-service micro-businesses
208. GitHub Issues → Forge Nova task/approval sync
209. GitLab and Bitbucket connectors (parity with GitHub for non-GitHub agencies)
210. npm/PyPI publish pipeline for devs selling code tools/templates as digital products
211. Vercel/Netlify deploy connector — one-click deploy for the website builder's output
212. Docker Hub/container registry connector for micro-SaaS sellers
213. OpenAPI/Swagger doc auto-generator from a business's own API usage
214. AI code-review agent for a dev-service business's pull requests
215. Freelance marketplace connector (Upwork/Toptal) — pulls leads straight into the CRM pipeline
216. Status-page connector (Statuspage/BetterStack)
217. Error-tracking connector (Sentry) — surfaces prod errors as ops "incidents"
218. CI usage/cost tracker — rolls CI minutes into the expense ledger automatically
219. Domain registrar connector (Namecheap/Cloudflare Registrar) — buy/renew domains in-app
220. SSL certificate expiry monitor for connected sites

## B. Cloud Infrastructure (221–231)
221. AWS connector (Cost Explorer, S3, Lambda) — cost tracking + simple serverless deploy
222. Google Cloud connector (Cloud Run, BigQuery)
223. Azure connector
224. Cloudflare R2/Workers connector for file storage + edge functions
225. Supabase BYO-database connector for technical users
226. DigitalOcean / Render / Railway one-click hosting connectors
227. Cloud-spend anomaly alerts (feeds the existing anomaly-alert engine)
228. Backblaze B2 backup connector, parallel to the existing R2 nightly backup
229. CDN analytics connector (Cloudflare/Fastly) — feeds campaign analytics
230. Infrastructure-as-code starter generator (Terraform/Pulumi) per deployed micro-business
231. **Flag, not a feature:** no scheduled-job/cron package exists anywhere in the repo yet (`@nestjs/schedule` or equivalent is absent). Recurring invoices, nightly backups, the birthday outbox, dunning reminders, and the weekly business report all need something to fire them on a timer — none currently can run unattended. This blocks several "partially implemented" items from Phase 2.

## C. Finance & Banking (232–247)
232. Open banking connector (Plaid/TrueLayer/Mono) — real bank-feed pull, not CSV import
233. Wise/Remitly connector for cross-border payouts
234. Crypto payment connector (Coinbase Commerce) for digital products
235. Real BNPL lender connector (beyond the readiness score already built)
236. Payroll provider connector (Gusto/Deel/Remote) — runs real payroll, not just tracking
237. Tax e-filing connector per country — actually submits, doesn't just calculate
238. Invoice-factoring/early-payment connector
239. Business card connector (Brex/Ramp-style) — auto-categorizes spend into the ledger
240. Business insurance marketplace connector
241. Grant/funding database connector matched to a business's profile
242. Multi-bank aggregation dashboard
243. Automated "round-up" savings sweep
244. Virtual card issuing (Stripe Issuing) — spend-capped cards per staff/vendor
245. FX exposure/hedging alert for dual-currency books
246. Business credit-bureau monitoring connector (feeds the loan-readiness score)
247. Accounts-receivable insurance connector (insures against customer non-payment)

## D. Lifestyle (248–255)
248. Real two-way Google/Outlook Calendar sync (beyond the AI scheduler)
249. Travel booking connector (Skyscanner/Booking.com) — captures business-travel expense at booking time
250. Ride-share/delivery connector (Uber/Bolt) — logs trips into the vehicle/fleet expense module
251. Utility-bill connector feeding the existing cold-storage/utility tracker
252. Personal/business expense splitter — flags a personal-card charge that looks business-related
253. Co-working space booking + auto-expense connector
254. Local trade-fair/market events feed, filtered to the owner's micro-business category

## E. Health & Wellness (255–261)
255. Wearable connector (Apple Health/Google Fit) feeding the existing owner time-budget guardrail — burnout/overwork signal only, never a diagnosis
256. Telehealth booking connector for health/wellness-category micro-businesses
257. No-show deposit automation tied to appointment bookings
258. Periodic, optional, non-clinical owner workload check-in — suggests a break or professional support only when workload signals spike, never labels or diagnoses
259. Gym/fitness-studio class-booking connector
260. Solo-operator health-insurance marketplace connector (no employer plan to fall back on)
261. Allergen/food-safety compliance connector for food micro-businesses

## F. Legal, Compliance & Admin (262–267)
262. Real e-signature connector (DocuSign/HelloSign), beyond the waiver/consent collection already built
263. Business registration connector per country — auto-files new-venture paperwork
264. Trademark/IP name-search connector before a product/brand launches
265. Data-residency/compliance mapping connector for GDPR-style reporting
266. Licenses/permits tracker per local jurisdiction and business category
267. Contract template library with jurisdiction-aware clauses (still ties to the "contract drafter" gap already flagged — not built)

## G. Marketing & Growth (268–272)
268. Dedicated ad-platform connectors: Meta Ads, Google Ads, TikTok Ads (the generic "paid acquisition runner" isn't connected to any real network yet)
269. Affiliate network connector (Impact/PartnerStack)
270. Podcast/newsletter sponsorship marketplace connector
271. Influencer-payment connector with contract + deliverable tracking
272. Review-platform connectors beyond Google: Trustpilot, Yelp

---
This is batch 1. More categories (logistics/delivery, education, agriculture, hospitality) and more depth per category to follow in later batches — flagging this as a first pass rather than padding it to hit a target number.
