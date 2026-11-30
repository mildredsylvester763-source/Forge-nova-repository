# Generated Integrations Backlog — Batch 1

**What belongs here:** a connector out to someone else's service. Every item is engineering-only on our side — the adapter, the config shape, the UI — built regardless of whether a live credential exists yet. The owner supplies his own key later, or an item is marked BYOK when it's the end user's own account. Nothing on this list is built yet.

**What does NOT belong here:** a native Forge Nova capability that works with zero external accounts. Those are tracked separately in `docs/FEATURES-BACKLOG.md`, numbered FEAT-xxx so the two lists never blur together.

Numbering: INT-206 onward, continuing past the original spec's ~205 items.

## A. Developer & GitHub
- INT-206. GitHub repo connector — auto-creates a private repo per generated digital product, with CI scaffolding — needs: GitHub OAuth app + token
- INT-207. GitHub Actions template marketplace — one-click CI/CD pipelines for dev-service micro-businesses — needs: GitHub token
- INT-208. GitHub Issues → Forge Nova task/approval sync — needs: GitHub token
- INT-209. GitLab and Bitbucket connectors (parity with GitHub for non-GitHub agencies) — needs: GitLab/Bitbucket tokens
- INT-210. npm/PyPI publish pipeline for devs selling code tools/templates as digital products — needs: npm/PyPI tokens
- INT-211. Vercel/Netlify deploy connector — one-click deploy for the website builder's output — needs: Vercel/Netlify API token
- INT-212. Docker Hub/container registry connector for micro-SaaS sellers — needs: registry credentials
- INT-213. OpenAPI/Swagger doc auto-generator from a business's own API usage — no external account, code-only (borderline feature — kept here since it documents the integrations layer itself)
- INT-214. AI code-review agent for a dev-service business's pull requests — needs: GitHub/GitLab token
- INT-215. Freelance marketplace connector (Upwork/Toptal) — pulls leads straight into the CRM pipeline — needs: Upwork/Toptal API access
- INT-216. Status-page connector (Statuspage/BetterStack) — needs: provider API key
- INT-217. Error-tracking connector (Sentry) — surfaces prod errors as ops "incidents" — needs: Sentry DSN/token
- INT-218. CI usage/cost tracker — rolls CI minutes into the expense ledger automatically — needs: GitHub/GitLab CI API access
- INT-219. Domain registrar connector (Namecheap/Cloudflare Registrar) — buy/renew domains in-app — needs: registrar API key
- INT-220. SSL certificate expiry monitor for connected sites — needs: nothing beyond the site's own domain (can run on public cert data)

## B. Cloud Infrastructure
- INT-221. AWS connector (Cost Explorer, S3, Lambda) — cost tracking + simple serverless deploy — needs: AWS IAM credentials
- INT-222. Google Cloud connector (Cloud Run, BigQuery) — needs: GCP service account
- INT-223. Azure connector — needs: Azure service principal
- INT-224. Cloudflare R2/Workers connector for file storage + edge functions — needs: Cloudflare API token
- INT-225. Supabase BYO-database connector for technical users — needs: Supabase project URL/key (BYOK)
- INT-226. DigitalOcean / Render / Railway one-click hosting connectors — needs: provider API tokens
- INT-227. Cloud-spend anomaly alerts (feeds the existing anomaly-alert engine) — needs: whichever cloud connector above is active
- INT-228. Backblaze B2 backup connector, parallel to the existing R2 nightly backup — needs: B2 application key
- INT-229. CDN analytics connector (Cloudflare/Fastly) — feeds campaign analytics — needs: provider API token
- INT-230. Infrastructure-as-code starter generator (Terraform/Pulumi) per deployed micro-business — no external account, code-only
- INT-231. **Structural flag, not an integration:** no scheduled-job/cron package exists anywhere in the repo yet (`@nestjs/schedule` or equivalent is absent). Recurring invoices, nightly backups, the birthday outbox, dunning reminders, and the weekly business report all need something to fire them on a timer — none currently can run unattended. This blocks several "partially implemented" items from Phase 2. No external account needed to fix this one — it's an internal package gap.

## C. Finance & Banking
- INT-232. Open banking connector (Plaid/TrueLayer/Mono) — real bank-feed pull, not CSV import — needs: provider API keys (region-dependent)
- INT-233. Wise/Remitly connector for cross-border payouts — needs: provider API keys
- INT-234. Crypto payment connector (Coinbase Commerce) for digital products — needs: Coinbase Commerce API key
- INT-235. Real BNPL lender connector (beyond the readiness score already built) — needs: lender partner API access
- INT-236. Payroll provider connector (Gusto/Deel/Remote) — runs real payroll, not just tracking — needs: provider API keys
- INT-237. Tax e-filing connector per country — actually submits, doesn't just calculate — needs: government e-filing API access per jurisdiction
- INT-238. Invoice-factoring/early-payment connector — needs: factoring partner API access
- INT-239. Business card connector (Brex/Ramp-style) — auto-categorizes spend into the ledger — needs: provider API keys
- INT-240. Business insurance marketplace connector — needs: insurance partner API access
- INT-241. Grant/funding database connector matched to a business's profile — needs: grant database API/licensing
- INT-242. Multi-bank aggregation dashboard — needs: same open-banking connector as INT-232
- INT-243. Automated "round-up" savings sweep — needs: bank connector + a sweep-capable account
- INT-244. Virtual card issuing (Stripe Issuing) — spend-capped cards per staff/vendor — needs: Stripe Issuing access
- INT-245. FX exposure/hedging alert for dual-currency books — needs: FX rate data provider
- INT-246. Business credit-bureau monitoring connector (feeds the loan-readiness score) — needs: bureau API access
- INT-247. Accounts-receivable insurance connector (insures against customer non-payment) — needs: insurer API access

## D. Lifestyle
- INT-248. Real two-way Google/Outlook Calendar sync (beyond the AI scheduler) — needs: Google/Microsoft OAuth
- INT-249. Travel booking connector (Skyscanner/Booking.com) — captures business-travel expense at booking time — needs: provider API keys
- INT-250. Ride-share/delivery connector (Uber/Bolt) — logs trips into the vehicle/fleet expense module — needs: provider API keys
- INT-251. Utility-bill connector feeding the existing cold-storage/utility tracker — needs: utility provider access (varies by region)
- INT-252. Personal/business expense splitter — flags a personal-card charge that looks business-related — needs: the bank connector already listed (INT-232)
- INT-253. Co-working space booking + auto-expense connector — needs: space-provider API access
- INT-254. Local trade-fair/market events feed, filtered to the owner's micro-business category — needs: events-data API

## E. Health & Wellness
- INT-255. Wearable connector (Apple Health/Google Fit) feeding the existing owner time-budget guardrail — burnout/overwork signal only, never a diagnosis — needs: Apple HealthKit/Google Fit OAuth
- INT-256. Telehealth booking connector for health/wellness-category micro-businesses — needs: provider API access
- INT-257. No-show deposit automation tied to appointment bookings — needs: the payments module already built, no new external account
- INT-258. Periodic, optional, non-clinical owner workload check-in — suggests a break or professional support only when workload signals spike, never labels or diagnoses — no external account, code-only
- INT-259. Gym/fitness-studio class-booking connector — needs: provider API access
- INT-260. Solo-operator health-insurance marketplace connector (no employer plan to fall back on) — needs: insurance marketplace API access
- INT-261. Allergen/food-safety compliance connector for food micro-businesses — needs: regional food-safety database access

## F. Legal, Compliance & Admin
- INT-262. Real e-signature connector (DocuSign/HelloSign), beyond the waiver/consent collection already built — needs: provider API key
- INT-263. Business registration connector per country — auto-files new-venture paperwork — needs: government registry API access per country
- INT-264. Trademark/IP name-search connector before a product/brand launches — needs: trademark database API access
- INT-265. Data-residency/compliance mapping connector for GDPR-style reporting — no external account, code-only (maps existing connector locations)
- INT-266. Licenses/permits tracker per local jurisdiction and business category — needs: regional licensing database access (or manual entry where no API exists)
- INT-267. Contract template library with jurisdiction-aware clauses — ties to the "contract drafter" gap already flagged, still not built — no external account, code-only

## G. Marketing & Growth
- INT-268. Dedicated ad-platform connectors: Meta Ads, Google Ads, TikTok Ads — the generic "paid acquisition runner" isn't connected to any real network yet — needs: each platform's ad API access
- INT-269. Affiliate network connector (Impact/PartnerStack) — needs: provider API key
- INT-270. Podcast/newsletter sponsorship marketplace connector — needs: marketplace API access
- INT-271. Influencer-payment connector with contract + deliverable tracking — needs: payment rail already built (payments module), no new external account for the payment part
- INT-272. Review-platform connectors beyond Google: Trustpilot, Yelp — needs: each platform's API key

---
Batch 1 only. More categories (logistics/delivery, education, agriculture, hospitality) and more depth per category to follow in later batches.
