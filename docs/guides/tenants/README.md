# Tenant Relations launch kit / ערכת השקה לקשרי דיירים

Row: `TENANTS-LAUNCH-KIT-2730` (documents only; no product code changed). Change note: `docs/changes/TENANTS-LAUNCH-KIT-2730.md`.

What a management company and the system administrator need to start Tenant Relations on a site. Written on 2026-12-19 from the code
of `origin/release/2720-all` (version 2.72, not yet released) and the change notes of the 2.73 branches; everything that arrives only
with 2.73 is marked "from 2.73" / "מ־2.73". Nothing here was checked against a real site, phone or WhatsApp number.

| Document | Hebrew (authoritative) | English |
|---|---|---|
| Guide for a management company: turning on the module and the gate, import, invitation and pairing, inquiries, payments and splitting by size, privacy requests, the privacy notice link, demo mode, a resident who leaves | [MANAGEMENT_GUIDE_HE.md](MANAGEMENT_GUIDE_HE.md) | [MANAGEMENT_GUIDE_EN.md](MANAGEMENT_GUIDE_EN.md) |
| Residents' privacy notice template - **a draft for counsel review**, built from what the product actually stores | [RESIDENT_PRIVACY_NOTICE_TEMPLATE_HE.md](RESIDENT_PRIVACY_NOTICE_TEMPLATE_HE.md) | [RESIDENT_PRIVACY_NOTICE_TEMPLATE_EN.md](RESIDENT_PRIVACY_NOTICE_TEMPLATE_EN.md) |

Not in this repository, on purpose: the questions for counsel, the counsel cover note, and the step list for a specific first site (they
carry site details and legal analysis). They are kept with the project's private planning material.

Rules for editing these files: no site names, addresses, hostnames, phone numbers or personal data (examples use `public.example.com` and
`05X-XXXXXXX`); a fact that is not certain is marked "to check" / "לבדוק"; keep the Hebrew and English versions in step.

Related: `docs/security/TENANTS_RESIDENT_GATE.md` (the gate's security and retention), `docs/changes/CR-TENANTS-2690.md` (the module's
design), `docs/privacy/` (the organisation's privacy documents for the operator side), and from 2.73 `docs/ops/TENANTS_GATE_SETUP_HE.md`
(the order of setting up the gate).
