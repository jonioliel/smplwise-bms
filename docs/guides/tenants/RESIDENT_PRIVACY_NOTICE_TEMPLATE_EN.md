# DRAFT FOR COUNSEL REVIEW: a template for the residents' privacy notice

Translated from `RESIDENT_PRIVACY_NOTICE_TEMPLATE_HE.md` (same folder, same commit). **The Hebrew text is authoritative** where the two
differ.

> **A draft for counsel review. Do not publish it or hand it to residents before counsel has reviewed it.**
> This is a template only. It is not legal advice, and it does not promise that using the product complies with the law.

**Written:** 2026-12-19, from what SmplWise Arx actually stores in the Tenant Relations module, in version 2.72 and with what arrives in
2.73.
**How the facts were checked:** against the code and the settings. The defaults are those of a new installation. The management company
can change some of them, and then the notice must be updated.

**Marks in the template:**
- **[square brackets]:** a detail the management company fills in, or a choice between options.
- **[from 2.73]:** a sentence that holds only when the site runs version 2.73 or later. On an older version delete the sentence; on a newer
  one delete only the mark.
- **[to check: ...]:** a fact the development team still has to verify. Delete before publishing.

**Before filling it in:** compare the building's settings with the table at the end ("Matching the settings"). The notice must describe
what is actually set.

---

## The notice to residents

**Privacy notice for the residents of [building name]**
Version [1], [date]

### 1. Who is responsible for the data
[Name of the management company / house committee], [address], runs the contact with the residents of [building name] with the building
management system SmplWise Arx. In this notice it is called "we".

**For privacy questions and requests:** [name or role], [phone], [e-mail].

### 2. What this notice covers
It covers the data kept about you in the building's system:
- your card in the residents' list;
- the building's residents' page, which you open on your phone;
- messages we send, also by WhatsApp;
- your inquiries;
- the tracking of the apartment's payment requests.

### 3. What data is kept about you, and where it comes from

| What | Detail | From |
|---|---|---|
| The card's details | name, apartment (and your extra units in the same building), role in the building (owner, tenant, committee member, chair, treasurer, business, other), mobile number, message language, move-in date and move-out date | from us: the building's list, a file we imported, or a record by hand |
| The apartment's details | the apartment's number or name, its kind (apartment, shop, office, storage), the entrance, and [from 2.73] the area in m², if we entered it to split payments by area | from us |
| Consent to WhatsApp messages | yes or no, when, and how it was given: on the page, by us, from a file, or by the opt-out word | from you, or from us |
| [On a commercial or mixed site] marketing consent | yes or no, and when | from you, or from us |
| Internal note | a note of the management on the card; only the management sees it | from us |
| Number change [from 2.73] | when the management changed the number on the card, and when it was confirmed to be the same person | the system |
| The phones you paired to the page | kind (browser or app), a general description of the device (for example "Android · Chrome"), when it was paired, when it was last active (rounded to the hour), the app version, and whether and why it was disconnected | from your device, when you sign in |
| Messages you received | the content, when they reached the page, when you marked them read, and what happened to the WhatsApp message | from us and from the page |
| Your inquiries | subject, the conversation with the committee or the management, and photos you attached | from you |
| Payments | the state of the apartment's payment requests (paid, reported, not paid, late, exempt), the apartment's amount, and your "I paid" reports with the means and the note you wrote (up to 140 characters) | from us and from you |
| Privacy requests | requests for a copy or an erasure, yours or recorded by the management on your behalf, how we told you about them, and what was done with them | from you and from us |
| Activity log | what was done on your card, when, and who did it: you, the management or the system. The log does not hold the content of messages | the system |
| View records | every time a staff member showed your full phone number or exported your file: who and when | the system |
| Link sends | when the link to the page was sent to you and what happened to it | the system |

**What we do not keep:**
- an ID number, a date of birth, a credit card or a bank account. The system refuses text that looks like a credit card number;
- the one-time sign-in code and the device's sign-in values are kept only in a one-way encrypted form, so they cannot be recovered;
- your network address is used for a moment only, to limit sign-in attempts, and is not kept in the residents' lists. [to check: whether
  the technical logs of the public server, or of the traffic provider, keep network addresses, and for how long]

**What is kept on your phone:**
- the page keeps a copy of the latest data on the phone, so you can read without a connection. That copy is deleted after 30 days at most;
- on signing out, the page forgets your details;
- the page uses a secure cookie that identifies the device.

### 4. Why we use the data
- **Running the building and keeping in touch with you:** messages, inquiries, and tracking payments to the committee.
- **A secure sign-in to the page:** a one-time code sent only to the number on the card, and limits on attempts.
- **An inquiry that becomes a service ticket,** when a professional is needed.
- **Records and control:** who viewed and who changed data about you.
- **Protecting you when a number changes** [from 2.73]: when the management replaces the number on a card, a notice goes to the previous
  number, and privacy requests wait a week.

### 5. Must you give the data
- **Signing in to the residents' page is not required.** Without the page you get our messages in other ways, such as the building's
  notice board, or WhatsApp if you agreed.
- **To sign in to the page,** your phone number must be on the card.
- **WhatsApp messages are optional.** On the first sign-in you can choose not to get them. You can change the choice at any time.

### 6. Who sees the data about you

| Who | What they see |
|---|---|
| **The management company** | all the building's data. Your phone number is shown masked, and a staff member who shows it in full is logged |
| **House committee members** | name, apartment, role, and whether you are signed in to the page. [Phone numbers: **they see** your number masked and can show it with a press that is logged / **they do not see** your number]. They also see inquiries you addressed to the committee, and how many people read a message, without names. They do **not** see your WhatsApp consent, your residence dates, the internal note or your privacy requests. Payment state: [no / the whole committee] |
| **The committee chair and the treasurer** | what committee members see, and also [the apartment's payment state and your "I paid" reports, including the note you wrote] |
| **The system administrator** [name or role] | full technical access to the system |
| **Other residents** | do not see your details. A message on the lobby notice board carries no personal details. Residents of the same apartment see the apartment's payment requests |
| **Whoever held the number on the card before** [from 2.73] | when the management replaces the number on the card, the previous number gets a fixed notice that the number was updated. It carries no name, building or link |
| **The service ticket staff** | when your inquiry becomes a service ticket: name, apartment and building. The number is masked and shown only to those allowed. [to check: what an outside contractor the ticket is passed to sees; at least what the staff wrote in the ticket] |
| **WhatsApp** (Meta) | the one-time sign-in code, the link to the page, and messages to those who agreed. All are sent from the WhatsApp number of [the building / the management company] |
| **The traffic provider** [provider's name, for example Cloudflare] | carries the traffic between your phone and the building's page |
| **A backup storage provider** [if set: provider's name] | a copy of the system's backup |
| **The software vendor SmplWise** | [to check: whether there is support access, on what terms, and who approves it] |

### 7. Where the data is kept
- **The place:** on the building system's computer, at [location]. There is no central server holding the residents' lists of several sites.
- **Backups inside the system:** a daily backup (the last seven are kept), a backup before every version update (the last five), a backup
  before a restore (the last three), and backups made by hand.
- **Further backups:** [a backup of the home system] [an off-site backup, if set: where].
- **Not in a backup:** the phones you paired and the codes.

### 8. How long the data is kept

| What | How long |
|---|---|
| Messages | [12] months from the send |
| Inquiries, with photos | [24] months from the inquiry's close |
| Payments | [24] months from the payment request's close |
| Activity log | [24] months |
| Number view records and export records | [36] months |
| Link sends | [12] months |
| Sign-in attempts to the page | 24 hours |
| A paired phone not used | disconnected after [180] days |
| Browser sign-in | ends after [30] idle days, and after [90] days in all |
| A disconnected phone | deleted from the list after 30 days |
| After you leave the building | your details are deleted [30] days after you leave |
| Backups | until they are replaced: [7] days for the daily backup, [period] for the pre-update and off-site backups |

**What stays after an erasure or after you leave:**
- the apartment's payment rows, with the treasurer's notes. These are the building's records;
- service tickets opened from your inquiry, in the staff's wording;
- the activity log, without values: what was done and when, without your name, number or content;
- "former resident" shows in place of your name.

**Restoring a backup:** if a backup made before the erasure is restored, the system erases you again. [from 2.73] If you left after the
backup was made, the restore removes you again.

### 9. Your rights
- **A copy of the data:**
  - on the residents' page › "My data" › "Ask for a copy of my data". You can also ask us;
  - when the copy is ready, it shows on the page for 7 days;
  - the copy does not hold the management's internal note, or staff names;
  - [to check: the copy holds the details of the photos you attached to inquiries, such as size and date, and not the photos themselves.
    The photos are seen in the inquiry on the page]
- **Erasure:**
  - in the same place: "Ask to erase my data";
  - the management company handles the request;
  - what stays after an erasure is listed in section 8;
  - [from 2.73] if you asked for an erasure on the page and left before we handled it, the system carries it out by itself when your
    details are deleted.
- **Correction:** contact us. The page itself cannot edit the details.
- **Stopping WhatsApp messages:** in the page's settings, or by answering one of our messages with the opt-out word. It applies before the
  next message.
- **Disconnecting a phone:** on the page › "My phones". If you see a phone there that is not yours, disconnect it and tell us.
- **A request we recorded on your behalf:** if you contacted us in person, by phone or in writing, we can record a copy or erasure request
  on your behalf:
  - you get a notice on the page, and by WhatsApp if you agreed;
  - if you did not ask for it, press **"I did not ask for this"**, and the request is withdrawn;
  - an erasure recorded on your behalf is not carried out before [7] days from the record, and another staff member than the one who
    recorded it carries it out.
- **If the number on your card was replaced** [from 2.73]: a copy or erasure request in the week after the change waits until the week
  ends. The card's earlier inquiries are not shown to the new number in that week, unless another staff member confirmed you are the same
  person.
- **After you leave:** [from 2.73] contact us. We can record a copy request on your behalf until [30] days after you leave, and an erasure
  request after that too. [to check: the 2.73 screen cannot pick a former resident yet; it arrives in a follow-up row] [to check: how we
  hand the copy to you: in person, or to an e-mail address you give us at that moment and that is not kept]
- **Complaint:** [the details of the Privacy Protection Authority, as counsel advises]

### 10. Security
- **Signing in to the page:** only with a phone number that is on the card, and a one-time code sent to it by WhatsApp. **Nobody at the
  management will ever ask you for the code.**
- **The link to the page** shows only the building's name. It is never sent together with a code.
- **Phone numbers** are shown to staff masked. Every full view and every export is logged.
- **The residents' page** is separate from the staff's system. It gives no access to cameras, devices or staff screens.

### 11. Where this notice is, and changes to it
- [from 2.73] A link to this notice is on the residents' page sign-in screen, and on the building's printed join sheet. [before 2.73: the
  notice is handed out on paper, or hung in the lobby]
- We update the notice when the use of the data changes. The version and date at the top show the current text.

---

## Appendix for whoever fills it in: matching the settings

Before publishing, compare the notice with what is actually set on the site, in Settings › Tenant Relations.

| In the notice | The setting | Default |
|---|---|---|
| Section 6, the committee and phone numbers | What the committee sees › "Phone numbers" (per building) | on: the committee sees masked numbers, with a logged "show" |
| Section 6, who sees payments | What the committee sees › "Who paid" | chair and treasurer |
| Section 6, the resident file for the committee | What the committee sees › "The resident file" | basic |
| Section 3, marketing consent | "Site kind": commercial or mixed | residential: the row is not needed |
| Section 5, the consent question | Privacy and retention › the WhatsApp consent question | after the first sign-in |
| Section 8, retention periods | Privacy and retention › "Keep ..." and "Delete a former resident after" | 12 / 24 / 24 / 24 / 36 / 12 months, 30 days |
| Section 8, disconnecting a phone | Phones › disconnecting a device not used | 180 days |
| Section 9, the wait for an erasure on a resident's behalf | Privacy and retention › "Wait before an erasure recorded on a resident's behalf" (system administrator) | 7 days |
| Section 9, the notice of a request on your behalf | Privacy and retention › "Notice to the resident" (system administrator) | on |
| Section 11, the link to the notice | Resident page and invitation › "Privacy notice link" [from 2.73] | empty |
