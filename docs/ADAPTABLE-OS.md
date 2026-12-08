# Forge Nova - The Adaptable Business OS

One core, many business shapes. The same platform has to run a market trader,
a shipping company, a clinic, a software studio and a farm, the way one phone
OS runs on every phone. This document is how that adaptation works, and the
catalogue of what each kind of business gets. Nothing here is built yet
unless `FEATURE-REGISTRY.md` says so.

## The three layers

1. **Core** - what every business gets: identity, money, customers, the
   scheduler, the agent guard, audit, the usage meter, plans.
2. **Capabilities** - single abilities that can be switched on or off for a
   business (invoicing, stock, bookings, shipment tracking, payroll...).
3. **Industry packs** - a ready-made bundle for one kind of business:
   which capabilities are on, the forms and documents it needs, its chart of
   accounts, its rules, and its connectors. A business can use several packs
   at once (a bakery that also sells online and delivers).

## How a business adapts (the mechanisms)

- **Business profile.** Type (physical, digital, service, or a mix), industry,
  size, countries, currencies, languages, locations. Changing it can
  recommend packs and capabilities.
- **Capability switches.** Every capability on or off per business, and also
  gated by the paid plan.
- **Custom fields.** Add your own fields to any record (a clinic adds "allergies",
  a builder adds "permit number") without a code change.
- **Custom record types.** Create a new kind of record for something the
  platform has no word for ("vessel", "kiln batch", "church member").
- **Workflow and rules engine.** "When X happens, do Y", with every action an
  agent takes passing through the agent guard.
- **Templates.** Documents, forms, checklists, standard procedures and a
  starting chart of accounts per industry and country.
- **Units and measures.** Kilograms, litres, hours, square metres, seats,
  pallets; per-location stock; many currencies, taxes and languages.
- **Events.** Something happens (invoice overdue, shipment delayed) and the
  rules and agents that care wake up.
- **Apps.** Anything GENESIS or a third party builds installs with a
  manifest declaring what data it reads, what it may spend, and which cost
  drivers it uses.

## Connectors: two modes

Every outside connection (bank, shop, courier, phone, tracker) works in one
of two modes, chosen per connector:

- **Bring your own.** The customer links their own account or device; the
  platform uses their credentials.
- **Managed.** The platform connects for them using its own provider account,
  and the usage is metered and billed as a cost driver (the "if you pay, we
  connect for you" option).

The plan decides which connectors and which mode each customer may use.

## Tracking and telemetry hub

One place to follow anything that moves or reports from the field. The
platform connects to providers; it does not operate satellites or tracking
hardware itself. Satellite-based tracking means connecting to a satellite
tracker or data provider, either with the customer's own account or managed.

What can be tracked: parcels and courier shipments; freight containers and
vessels (ship-position data); flights and air cargo; road vehicles and
drivers (GPS and vehicle telematics); pallets, tools and assets (Bluetooth
and IoT tags); remote or off-grid equipment (satellite trackers); cold-chain
sensors (temperature, humidity); and weather or route risk.

What it does with it: live map, geofences (alert when something enters or
leaves an area), estimated arrival and delay prediction, alerts to the owner
and to the customer, proof of delivery, customs and document status, and
automatic updates to orders, invoices and stock.

Cost drivers: API (provider calls), MSG (alerts), STORE (location history).
Needs external: a tracking or data provider account per source (or managed).

## Industry pack catalogue

Each line is a pack and the capabilities it would bundle. All Not started.
This list is meant to keep growing; adding a pack is adding a row.

- **Retail and e-commerce:** product catalogue with variants, barcodes, point of sale, online store, marketplace sync, returns, loyalty, gift cards, abandoned-cart recovery, multi-store stock.
- **Wholesale and distribution:** price lists per customer, minimum order quantities, purchase orders, supplier scorecards, route and delivery planning, credit terms, back-orders.
- **Manufacturing and micro-factories:** bill of materials, work orders, production scheduling, machine and tool tracking, batch and lot traceability, quality checks, scrap and waste, make-to-order.
- **Food and beverage:** menus and recipes with costing, table and QR ordering, kitchen display, expiry and batch tracking, allergen labels, catering quotes, delivery, food-safety logs.
- **Agriculture and fishing:** crop and herd records, field and pond management, harvest and catch logs, input costs, weather alerts, cold storage, produce grading, buyer contracts, farm-to-market sales.
- **Logistics, shipping and courier:** shipment booking, carrier rate comparison, label printing, tracking hub, customs documents, proof of delivery, driver dispatch, fleet maintenance and fuel, freight forwarding, warehouse pick and pack.
- **Hospitality and short stays:** room and unit calendar, bookings and deposits, channel sync, housekeeping tasks, guest messaging, dynamic pricing, check-in and check-out, extras and upsells.
- **Health and wellness:** appointments with deposits, patient or client records with consent, treatment notes, prescriptions and stock, class and membership management, recalls and reminders, privacy and consent compliance.
- **Education and training:** courses and cohorts, enrolment and fees, timetables, attendance, assignments and grading, certificates, instructor payouts, parent communication.
- **Professional services (agency, consulting, legal, accounting):** client portal, retainers and time tracking, project billing, contract and document templates, e-signature, matter or engagement files, trust or client-money accounts, conflict checks.
- **Construction and trades:** quotes and bills of quantities, job costing, site schedules, crew and subcontractor management, materials ordering, permits and inspections, progress invoicing, equipment tracking.
- **Real estate and property management:** listings, viewings and leads, tenancy agreements, rent collection and arrears, maintenance requests, landlord statements, deposits, property inspections.
- **Automotive and mobility:** vehicle and parts inventory, service bookings, repair orders, inspections, rental and fleet scheduling, driver management, ride-hail or delivery earnings, insurance and licence reminders.
- **Creative and media (studios, creators, publishers):** project and shoot booking, asset libraries with licensing, client proofing and approvals, content calendar, royalties and revenue splits, memberships, merchandise.
- **Software and digital products:** subscriptions and licences, usage billing, trials, changelogs, support desk, affiliate and referral tracking, app store and marketplace listings, customer success playbooks.
- **Events and entertainment:** ticketing, seating, vendor and performer booking, run sheets, sponsorship tracking, door check-in, merchandise, settlement and payouts.
- **Non-profits, cooperatives and community groups:** members and dues, contribution circles (ajo, esusu, thrift), donations and receipts, grants and reporting, volunteer scheduling, fund accounting, meeting minutes and resolutions.
- **Energy and utilities (solar installers, generator and fuel businesses):** site surveys, system design quotes, installation scheduling, equipment serials and warranties, metering and meter-reading billing, maintenance contracts, fuel and generator cost tracking.
- **Import, export and trading:** purchase and sales contracts, letters of credit, customs and duty calculation, landed-cost costing, shipping documents, multi-currency and hedging, supplier and buyer verification.
- **Gig and marketplace sellers:** many-channel listing sync, order and returns routing, per-channel fees and profit, cash-on-delivery reconciliation, courier handoff, review and reputation management.
- **Repair and maintenance:** job tickets, parts and warranty tracking, technician scheduling, customer approvals for extra work, service history per item, recurring maintenance contracts.

## Cross-industry kit (every pack uses these)

Custom fields and record types, forms, checklists, standard procedures,
multi-location, multi-currency and tax, many languages, roles and approvals,
document and e-signature templates, calendars and resource booking,
notifications, reports and dashboards, import from spreadsheets and other
tools, and an audit trail.

## Compliance packs

Per industry and per country: required records, tax rules, licences and
permits, data-protection rules, and safety or quality logs. These are
templates and reminders, not legal advice; the owner (or a professional)
confirms them for each country.
