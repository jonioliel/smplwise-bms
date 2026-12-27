# Management company guide: running Tenant Relations

Translated from `MANAGEMENT_GUIDE_HE.md` (same folder, same commit). **The Hebrew text is authoritative** where the two differ.

**For:** a management company that runs a building with SmplWise Arx, and the system administrator who prepares the site for it.
**Version:** 2.75.0. Written on 2026-12-19 for 2.72 and 2.73, and updated on 2026-12-21 against the code and the English catalogue of 2.75.0.
**How it was written:** from the code and the change notes of versions 2.69 to 2.73. **Nothing here was checked against a real site, a real
phone or a real WhatsApp number.**

**Marks used in this guide:**
- **(from 2.73), (from 2.74), (from 2.75):** arrived in that version and works in 2.75.0. An item with no mark was already in 2.72. Anyone installing an older version needs to know where it started.
- **(from 2.72):** arrives with version 2.72.
- **To check:** not certain from the code, or not yet tried on a real site.

UI labels are given in the English interface wording where it is known; the Hebrew interface is the reference.

---

## Contents

0. Before you start: what exists and what does not yet
1. Turning on the module and the residents' gate
2. The building structure
3. Importing residents and units from a file
4. Invitation and pairing
5. Messages to residents
6. Inquiries
7. Payments and splitting by size
8. Privacy requests
9. The privacy notice link
10. Demo mode
11. When a resident leaves
12. What the committee sees
13. A short check before inviting residents
14. Common problems

---

## 0. Before you start: what exists and what does not yet

**What the module does:**
- Defines the building: floors, and the apartments on each floor. On a commercial site they are called "units".
- Keeps a card for every resident: name, apartment, role, phone and WhatsApp consent.
- Sends messages to the whole building or part of it: on the residents' page, on the lobby notice boards and by WhatsApp.
- Receives inquiries from residents. One inquiry can become a service ticket.
- Tracks payment requests, including "I paid" from the resident and the treasurer's approval. **No money passes through the product.**
- Handles privacy requests: a copy of the data, or an erasure.

**Residents** use the "residents' page": a web page of the building, in Hebrew and English. They sign in with their phone number and a
one-time code by WhatsApp. A resident has no user name and no password.

**Not yet:**
- **The Android residents' app.** It is not offered for download yet, so every resident uses the page in a browser. **To check:** this
  changes only after the owner creates a separate signing key for the app.
- **Doors:** door access, a personal code, guest invitations, remote opening. Their settings are on the screen and are stored, but do
  nothing until the next phase.
- **Committee mode on the residents' page:** exists from 2.74, off by default. See chapter 12.
- **Collection and card payments.** None at all. There is no field for a credit card or a bank account.
- **Arabic and Russian on the residents' page:** exist from 2.75, marked "preliminary translation" until a native reader approves them. See chapter 4.
- **Parking as a unit kind and an area column in the import:** both exist (parking from 2.74, the import area column from 2.73).
- **Choosing a former resident in the privacy screen.** See chapter 11.

---

## 1. Turning on the module and the residents' gate

### 1.1 Who turns it on
Only the **system administrator** turns on the module and the gate: the installer, or the owner in the system administrator role. The
management company cannot.

### 1.2 Turning on the module
1. **Settings › Tenant Relations › General › "Turn the module on".** While the module is off, the notice board stays exactly as today.
2. **"Site kind":** residential, commercial or mixed. A building may have its own kind. The kind changes the words on the screens:
   - **Residential:** residents, apartments and the house committee. The category is called "Tenant Relations".
   - **Commercial:** businesses, units and representatives. The category is called "Publishing".
3. **After it is on,** the Tenant Relations category takes the place of "Notice board" in the side rail. Its tabs: messages to
   residents, residents, building structure, inquiries, payments, privacy, committee and permissions (from 2.74, for whoever holds a committee permission) and notice board. Everyone sees only the tabs they are allowed.

### 1.3 Roles: who sees residents
Nobody sees residents until given a role. Roles are given in **Settings › Users and permissions**, with one or more buildings per user.

| Role | For | What it gives |
|---|---|---|
| Tenant Relations: management company | the management company's staff | everything in the building: cards, structure, messages (urgent too), inquiries, payments, privacy, export, and the module settings the management company may change |
| Tenant Relations: committee member | house committee members | the residents' list, messages, inquiries addressed to the committee. See chapter 12 |
| Tenant Relations: chair and treasurer | the committee chair and the treasurer | as a committee member, plus managing payments |

**Three committee permissions (from 2.74):** managing the committee's members and approving their phones (the management company and the system administrator), exposing schedule values to the committee (the system administrator only), and approving or declining changes the committee asked for (the management company and the system administrator). None is implied by another permission.

**Good to know:**
- **A role on the resident's card is not a permission.** Marking "committee member" or "treasurer" on a card only serves message
  audiences. For a committee member to sign in from a computer, the system administrator opens a user and gives it a role. The card and
  the user are not linked by themselves.
- **You need at least two people who handle privacy.** A request the management recorded on a resident's behalf, and a request that
  came in the week after a number change, are carried out only by **another** manager (chapter 8). When the management company has one
  user only, the system administrator is the second.
- **To check:** the exact steps to open a remote user for a committee member or a management company employee.

### 1.4 The residents' gate: what the system administrator prepares
The gate is the address residents open on their phone. It opens only when three things are on: the add-on option `tickets_public`, the
module, and the gate switch.

The right order:
1. **A dedicated hostname for the public pages** (**from 2.73** this is an explicit requirement). The residents' page and the service
   tickets' handler page get a hostname of their own, for example `public.example.com`: not the home system's hostname and not the
   operator interface's. **Decide on the name before inviting residents:** the link and the QR sheet carry it, and a later change means
   printing and sending again. Details: `docs/ops/TENANTS_GATE_SETUP_HE.md` (from 2.73) and `docs/ops/CLOUDFLARE_SETUP_HE.md` (updated in 2.73).
2. **The add-on option `tickets_public`:** on. Despite its name it opens the whole public server, the gate included.
3. **The public address:** in **Service management › General › "handler page"** type `https://` and the hostname only, and press
   "check address". The screen is there while the service management module is on, and the address changes only from a local session.
   Every building's link is built from this address. Without it the link screen says "The site has no public (https) address yet".
4. **The switch:** Settings › Tenant Relations › General › **"Residents' page"** on.
   - **Before you turn it on:** A new inquiry from a resident sends no alert to the staff, and the list does not refresh by itself. The correction is planned for 2.83. Until then, open **Tenant Relations › Inquiries** several times a day, and refresh the page if it is already open. Tell the residents: in an emergency, call. Do not write in the app.
   - **"Sign in from a browser too":** leave on. Every resident signs in from a browser for now, so turning it off closes the page for all.
   - **"Residents' page path":** leave `home` unless there is a reason.
5. **A WhatsApp number** for the residents' messages and sign-in codes: **Settings › Messaging channel**, the uses "messages to
   residents" and "sign-in codes of the residents' app". Without a number no code is sent.
6. **Check the system health page** (Settings › General › System health):
   - **"Residents' gate":** it must say "Open to residents.". Any other sentence says what is closed.
   - **"Public pages hostname"** (**from 2.73**): must be fine. An orange warning means there is no public address, the hostname is
     shared with the operator interface, or an old route is still in place.

### 1.5 The module's settings
Settings › Tenant Relations. Groups: General, Phones (from 2.75 it also holds "Pairing holds that raise a warning", default 3 times, and "Time window of the holds warning", default 24 hours; system settings only), Messages and inquiries, Payments, What the committee sees, Privacy and retention,
App and phase B, The gate: limits and timeouts, Resident page and invitation.
- **The defaults are good to start with.** You can start without changing anything, except the decision on the committee's view of phone
  numbers (chapter 12).
- **The management company changes most settings.** A setting marked "the system administrator changes this" is the administrator's.
- **A setting for one building:** at the top, pick the building under "settings of". After a change it says "changed for this
  building". "Back to the installation's setting" undoes it.
- **Every change is logged:** who, when, and the value before and after.

### 1.6 Turning off
- **The gate off:** the page closes for residents, and every paired phone is disconnected at once. The data stays. When it is on again,
  every resident signs in again with number and code.
- **The module off:** the category disappears and the notice board goes back to what it was. Pairings end here too; the data stays.

---

## 2. The building structure

### 2.1 Buildings and floors
- **Buildings and floors are not defined in the module.** They come from the site's structure tree, the same tree the maps and cameras use.
- **A new building:** **Map › Sites and buildings**, from a computer.
- **A missing floor** can also be added on the "Building structure" screen. It is added to the same tree.

### 2.2 The "Building structure" tab
- **Who edits:** only the management company and the system administrator. The chair and the treasurer see it and cannot change it.
- **Every save is logged.**

**A. Quick start,** for a new building:
1. Pick how many apartments each floor has. Then adjust a given floor with "fewer" and "more".
2. Set how many apartments the top floor has, for example penthouses.
3. Pick what the ground floor holds: like the other floors, shops, or a lobby only.
4. Pick the numbering: running (1, 2, 3), by floor (51, 52), or keep the existing names.
5. Press "Preview". The screen shows what will be created, changed or removed. Nothing is saved before you confirm.
6. An apartment with cards is never deleted. The screen says it stays.

**B. Editing by floor.** Pick a floor and an apartment:
- **Add an apartment:** it gets a letter, for example 23A, and the neighbours' numbers do not change.
- **Rename:** the cards and the paired phones stay with the apartment.
- **Type** (**from 2.78** a list of every unit type, see 2.3): what the unit is called on every screen comes from its type, for example "Room 304" or "Shop 12A". An existing unit does not change type by itself: a storeroom stays a storeroom.
- **"Vacant"** (**from 2.78** a key beside the type): a state, not a type. A vacant shop is still a shop. A vacant unit cannot hold a card, and a unit with a card cannot be marked vacant.
- **Area** (**from 2.73**): an "area" field in m² under the apartment's name, with a "save the area" button. The area is used only for a
  payment request by area (chapter 7).
- **Merge:** the cards of one apartment move to the other. When the same phone is on both, the two cards are folded into one. This can
  be turned off with "Fold a duplicate card when merging apartments".
- **Remove:** an apartment with cards is removed only after its cards are moved to another apartment. No card is deleted silently.
- **Copy the floor's layout** to other floors.

**C. Import a file.** See chapter 3.

**D. Types** (**from 2.78**). See 2.3.

**To check:** a building with several entrances. The quick start has no entrance field. Set the entrance per apartment when editing, or in
the "entrance" column of the import.

### 2.3 Unit types (from 2.78)
A mixed building has apartments, shops, a whole leased floor, hotel rooms, storerooms and parking. Every unit has a type, and the type
says what it is called everywhere: the building, the resident card, messages, inquiries, payments, exports and the residents' app.

**The types that come with the product:** apartment, unit, shop, office, floor, room, storeroom, parking. They cannot be removed, but
they can be renamed ("Shop" to "Boutique") and given their original name back.

**A type of your own:** **Settings › Tenant Relations › "Unit types" › "New type"**. For the system administrator, or whoever holds the
Tenant Relations settings right for the whole installation.
1. **Singular and plural** in Hebrew. English, Arabic and Russian are optional; a language without a translation shows the Hebrew name.
2. **"Behaves like":** apartment, shop, office, storeroom or parking. Payments by kind, a message's audience and the import count it so.
   For example, a clinic behaves like an office.
3. **An icon.**
4. **Removing:** a type that has units is removed only after choosing the type that replaces it. Cards and payments do not change.
- Up to 60 types per installation.

**On "Building structure" › "Types":**
- **"Type of new units":** for the whole building, and for each floor if needed. It applies to units created from now on: by hand, by the
  quick start and by an import without a type column.
- **"Change the type of several units":** choose units on several floors, a whole floor or the whole building, then a type, the "vacant"
  state, or both. It is all or nothing: if one unit cannot change, none does, and the screen says which.

**The number and the name are free:** 304, 12A, "Garden 2". Two units of one building may carry the same number only under different types,
for example apartment 1 and parking 1.

---

## 3. Importing residents and units from a file

### 3.1 Where
Building structure › **"Import a file"**. Each import belongs to one building. A row naming another building is refused.

### 3.2 The file
- **Format:** Excel (xlsx) or CSV. A CSV saved from Hebrew Excel is read as it is. An old xls is refused: save it again as xlsx.
- **Size:** up to about 960 KB and 5,000 rows. Only the first sheet is read.
- **First row:** headers. Columns are recognised by name, in Hebrew or English.
- **Required:** a floor column and an apartment column.
- **A column the product does not know** is shown as "not imported", and nothing from it is stored.
- **A formula** in a cell is stored as text and not computed.

| Column (possible header) | What to write | Notes |
|---|---|---|
| Building | the building's name | optional; if present it must be the chosen building |
| **Floor** | a number: 0, 1, -1; also "ground" or "lobby" | required; a missing floor is created |
| **Unit** (or apartment, shop, office) | the unit's number or name | required; a missing unit is created. When the building has two units of one number, the kind column is needed too |
| Kind | the name of a unit type from the list (2.3), singular or plural, or "vacant" | affects a new unit only. A re-import that calls a storeroom parking keeps it a storeroom and warns. Empty: the usual type of the floor or the building. An unknown word: see below |
| **Area** (**from 2.73**, optional) | a positive number in m², for example 85.5 | fills the apartment's area. A wrong value, or another area for the same apartment in two rows, refuses that row only. An empty cell never clears an area |
| Entrance | the entrance's name | affects a new apartment only |
| Name (or full name, resident's name) | the resident's name | without a name no card is created |
| Phone (or mobile) | an Israeli mobile number of ten digits, or in +972 form | the leading zero may be left out |
| Role | owner, tenant, committee member, chair, treasurer, business, other | empty: "tenant"; on a commercial site "business" |
| Language | Hebrew or English | empty: Hebrew; messages are sent in this language |
| WhatsApp consent | yes, no, unknown | an empty cell changes nothing; see the warning in 3.6 |
| Marketing consent | yes, no, unknown | relevant on a commercial or mixed site |
| Note | free text | an internal note; only the management sees it, and it is not in the copy a resident gets |
| Extra units | the same person's other apartments, separated by commas | see 3.3 |

**Example** (names and numbers are placeholders):

| Floor | Apartment | Name | Phone | Role | Extra units |
|---|---|---|---|---|---|
| 1 | 1 | Example resident A | 05X-XXXXXXX | owner | |
| 1 | 2 | Example resident B | 05X-XXXXXXX | tenant | |
| 2 | 5 | Example resident C | 05X-XXXXXXX | owner | 6 |
| 2 | 6 | | | | |

**A type the product does not know (from 2.78):** the file is not refused. The list "Unknown types" shows beside the preview, and each word
gets one of these answers:
- **An existing type.** A similar one is offered first, for example "Maybe Shop".
- **"Create a new type":** only for people who may manage the types.
- **"A vacant unit (not a type)".**
- **"Without these rows".**

Saving opens once every word has an answer. Nothing is saved before that, except a new type you created.

### 3.3 An extra unit for the same person
One person may hold several units, for example the owner of two apartments, or a business with two shops.
- **What it means:** the person is one card, with one file, one consent and one message. A payment request stays a separate row per unit.
- **How many:** up to 20 extra units, in the same building only. A unit in another building needs a second card.
- **An import never removes an extra unit.** Remove it on the resident's card.

**A template to download (from 2.74):** on the import screen, before a file is chosen, the keys "Download the template (Excel)" and "CSV template". The header names every column the import reads, and one sample row is replaced or deleted before the import. In the Excel file every column is text, so a leading zero stays.

**An extra unit created in the same file (from 2.73):**
- **What changed:** the "extra units" column may name an apartment that another row of the same file creates. In the example above,
  apartment 6 is created by the fourth row and linked to resident C in the same import.
- **The order of the rows does not matter.** The row that creates the apartment is read first.
- **In the preview** the row says it is linked to unit 6, which row 4 creates.
- **Errors, per row:**
  - an apartment that is not in the building and that no good row of the file creates: "extra unit unknown";
  - two rows that each link the apartment the other creates: "rows that wait for each other". Usually a typing mistake; the other rows of
    the file are still saved;
  - a new apartment of kind "vacant" cannot be an extra unit.
- **The save is all or nothing:** if something fails half-way, no apartment, card or link is saved.

**Before 2.73:** the extra unit must exist before the import. Build the structure first, or import the file twice.

### 3.4 The preview
1. Pick a file. The product shows which columns it recognised.
2. It shows what the save will do: new floors, apartments and cards; existing cards that will be updated (an existing card is found by
   its phone in the same apartment); extra units that will be linked; rows without a change; and rows with an error, each with its reason.
3. Phone numbers are masked here too.
4. **"Download the error rows":** take the bad rows, fix them, and import again.
5. **"Save":** saves only the good rows, all at once.
6. If someone changed the building meanwhile, the screen asks to read the file again.

**An import never deletes and never renames. It never changes the number of an existing card either.**

### 3.5 A card by hand
**Residents** tab › pick an apartment › **"New resident card"**. On the card: name, phone, role, message language, "Lives here from" and
"lives here until", an internal note, and extra units.
- **Up to 4 different phone numbers per apartment.** A setting, per building.
- **One number cannot be on two cards in the same building.**
- **"Lives here from" sets the first month of payments the resident sees** (**from 2.73**). When it is empty, the resident sees payments
  from the month the card was created. See chapter 7.

### 3.6 Warning: WhatsApp consent
Write "yes" in the consent column only when the resident really agreed, for example on a signed form, and keep the form. This consent
decides whether a link and messages may be sent to them by WhatsApp. **To check with counsel** what consent is enough.

### 3.7 The resident file and the apartment file
- **Open** from the resident's card, or from the apartment's header.
- **Six parts:** details with their history, inquiries and service tickets, access (empty until the doors phase), payments, messages,
  and the activity log.
- **An export of a file or a log** is logged.

---

## 4. Invitation and pairing

### 4.1 The building's link
**Residents** tab › **"Link to the app"**.
- **One link per building.** The link shows only the building's name. Signing in also needs a number that is on a card and a one-time
  code, so the link may hang in the lobby.
- **On the screen:** copy, a QR code, and a **"Printable sheet"** with the code, the address and a short explanation. Below it: cards,
  paired, link sent, link not sent.
- **On the printable sheet, from 2.73:** when a privacy notice link is set (chapter 9), the sheet's last line is "Privacy notice:" and the
  address.
- **"Replace the link"** for a link that leaked:
  - the old link stops working at once, also in messages already sent and sheets already printed;
  - messages still waiting to be sent are cancelled;
  - phones already paired keep working;
  - after the replacement, send and print again.

**Lobby poster (from 2.75):** in the same dialog, on the "The link" tab, the "Lobby poster" line, for whoever manages the building.
1. "Print the poster" opens one A4 page. "PDF" downloads it as a file.
2. On the poster: the building's name, a Hebrew and an English title, a QR code of the link with the address under it, three joining steps in both languages, a note that nobody asks for the one-time code, the privacy notice address when one is set, and a poster code and the day. No card, unit, phone number or one-time code is on it.
3. A poster needs a public https address. Without one there is no poster.
4. After "Replace the link", every poster with an earlier code opens nothing. The dialog warns: "The link was replaced. Posters with an earlier code open nothing."
5. The warning stays until a manager presses "Mark replaced" and confirms that the posters at every entrance were replaced. Printing a new poster alone does not clear it.

**The page's language (from 2.75):** the resident picks Hebrew, English, Arabic or Russian in the page's settings. Arabic and Russian are marked "preliminary translation" until a native reader approves them, so residents are not promised a final wording. Each language loads only when it is picked, and the pick is kept on the phone.

### 4.2 Sending the link by WhatsApp
From "Link to the app" › **"Send to residents"**: to the whole building, a floor or an apartment. From one resident's card: **"Send the
link"**.
- **Before sending, the screen shows:** who will get it; who got it and did not install, and so gets it again (can be turned off in the
  settings); and who cannot get it, each with the reason.
- **Who will not get it:**
  - **a resident without WhatsApp consent.** At first most residents' consent is "not asked yet", so most will not get the link by
    WhatsApp. For them use the printed sheet, the QR code in the lobby, or hand the link over in person;
  - a resident without a phone on the card;
  - on a commercial or mixed site: whoever did not agree to marketing;
  - whoever already got the link today (default: once a day);
  - whoever already got the link three times; send to them again from their own card only.
- **The messages go out slowly,** at the pace the residents may use on the shared number. The screen estimates the minutes.
- **The message** carries the building's name and the link, and no resident's name, apartment or number.

### 4.3 What the resident sees on opening the link
- **Android:** "The app is not available for download on this site yet. The same service works in the browser." Press **"continue to
  the building's page"**.
- **iPhone:** the page opens in the browser, with how to add it to the home screen.
- **Computer:** an explanation to open the link on the phone.

### 4.4 Pairing: how a resident signs in
1. The resident types the phone number the management holds.
2. If the number is on a card of the building, a 6-digit code is sent to it by WhatsApp, valid for 5 minutes. The screen looks the same
   when the number is not on any card, so nobody can find out who lives in the building.
3. The resident types the code and reaches the page's home.
4. On the first sign-in the page asks once whether messages may also be sent by WhatsApp. The answer can be changed at any time in the
   page's settings.

**Limits worth knowing:**
- **Codes to one number:** one a minute, three an hour, six a day.
- **Wrong tries:** five wrong codes end the attempt. Three such attempts in 24 hours pause the number for 24 hours. Phones already paired
  keep working.
- **Requests from one network:** up to 20 in 10 minutes and 100 a day. Many residents of one cellular carrier look like one network.
  **From 2.73** one network also cannot take more than a third of a building's join window. So **send links floor by floor**, not to the
  whole building at once.
- **Phones and devices:** up to 4 numbers per apartment and 2 devices per number. With a third device the oldest is disconnected.
  These are settings.
- **Browser sign-in:** ends after 30 idle days or 90 days in all. A phone not seen for 180 days is disconnected. The resident then signs
  in again: number and code.

### 4.5 A resident who refused WhatsApp
No code is sent to them. Only the system administrator can create a **"Manual join code"** on the card:
- valid for 30 minutes, shown once, and logged;
- handed to the resident in person;
- the WhatsApp refusal stays in force.

### 4.6 What the resident card shows
The "app" row shows one of three states: the link was not sent yet; a link was sent on a date and no phone is paired; or the paired
phones, when they were paired, when they were last active, and whether in a browser or in the app.
- **"Disconnect"** ends a phone at once. To come back, the resident signs in again with number and code.
- **"Approve phone"** (**from 2.73**): beside a phone that waits for approval. This happens only when the setting "Another device waits
  for approval" is on and the card already has a paired phone. The product asks before approving, and the approval is logged. **Before
  2.73 there is no such button, so leave the setting off.**
- **"Lift the pause"** (**from 2.73**): in the row "Phone pairing: paused until ...", when the number was paused after failed attempts.
  It resets the attempts, and the resident can ask for a new code at once. Logged. **Before 2.73 the resident waits 24 hours.**
- Both buttons appear only to whoever manages residents in the building.

---

## 5. Messages to residents

**Messages to residents** tab.
1. **To whom:** the whole building, floors, apartments or roles (owners, tenants, the committee). Pick on the building picture.
2. **What:** a title and a body. A template can be the start.
3. **Who gets it:** before sending, the screen shows who gets it and how (on the page, on the notice board or by WhatsApp), and who does
   not and why.
4. **Send:** two presses. The second is "yes, send to N".

**WhatsApp:**
- **A normal message** goes by WhatsApp only to whoever has no paired phone and agreed to WhatsApp.
- **An urgent message** goes by WhatsApp to everyone who agreed. By default only the management company marks a message urgent.
- **No consent, no WhatsApp,** urgent included.
- **The budget:** all residents' traffic together gets at most 70% of the shared number's budget, and normal messages 50%. Service tickets
  and notifications always keep room.

**The notice board:** tick "the building's notice boards" and pick how many days the message shows: 1 to 30, default 7.

**After sending:**
- **Who read it:** the management company sees names; the committee sees counts only.
- **A reminder** to whoever did not read. WhatsApp reminders are off by default.
- **Withdrawing a message:** it leaves the page and the board, and WhatsApp messages not yet sent are cancelled.

---

## 6. Inquiries

**Inquiries** tab.
- **The resident** writes on their page to the committee or to the management company, with one photo per message. The setting "Inquiries
  go to" decides whether both, the management only or the committee only. It can be set per building.
- **The handler** sees only the inquiries addressed to them, the conversation, canned replies that can be edited, and a close button.
- **"Open a service ticket"** turns an inquiry into a service ticket. It works only while the service management module is on. The ticket
  shows the name, apartment and building, and the number masked, only to whoever may see numbers. The resident sees the state on the page.
- **Inquiries by WhatsApp** open nothing, unless "Residents may contact the management by WhatsApp" is on. It is off by default. The
  opt-out word always works.
- **After a number change on a card** (**from 2.73**) the new number does not see the card's earlier inquiries for a week. See 8.5.

---

## 7. Payments and splitting by size

**Payments** tab. The product only tracks. No money passes through it.

### 7.1 A new payment request
1. **"New payment request":** a title, a currency (shekel, dollar or euro), a due date, and how often: once or monthly.
2. **To whom:** the whole building, floors, apartments or unit kinds.
3. **Paid to:** free text, for example the treasurer's name or the committee's account. A payment link may be added; the resident sees it
   as text only.
4. **What the product refuses:** text that looks like a credit card number.

### 7.2 The amount: three ways (from 2.73)
Each request picks one way:

| Way | What you type | How it is computed |
|---|---|---|
| **The same amount for all** | one amount | every unit of the audience owes the same. This is the default, and in 2.72 the only way |
| **By unit kind** | an amount per group: apartment, shop, office, storeroom, parking (from 2.74), vacant unit. A type of your own (from 2.78) counts with the type it behaves like, and its name shows in the group's heading | a kind without an amount is left out of the request |
| **By area (m²)** | a rate per m² | each unit's area from the building structure, times the rate, rounded to a whole shekel (half rounds up). For example 85.50 m² × 12.50 = 1,068.75, so 1,069 |

**The preview:**
- Before the request opens, the screen lists every unit of the audience with its amount, the count and the total, in pages of eight.
- **A unit that cannot be given an amount** is marked in the list with the reason: no amount for this kind, no area, zero after rounding,
  or above the limit. **The request does not open until this is fixed.** No unit is left out silently.
- **"Back to editing"** keeps everything typed.
- **The area is typed on the "Building structure" screen** (chapter 2), or filled by the import's area column (chapter 3). A demand's default audience still leaves parking out, as it does storage.

**A monthly request by area:** every new month is priced by each unit's **current** area. A unit that lost its area is left out of the new
month, and the request goes on for the others.

**What the resident sees:** only their own amount. Not the area and not the rate.

### 7.3 From which month a resident sees payments (from 2.73)
- **The rule:** from the month of "Lives here from". When it is empty, from the month the card was created. For an extra unit: from the
  month it was linked.
- **A move to another apartment:** if "Lives here from" is earlier than the day of the move, it becomes the day of the move. So the
  resident never sees the payments of whoever lived there before. The move dialog says so.
- **The management may set an earlier date by hand,** for example when the resident lived there before the card was opened. That opens the
  earlier months on purpose.
- **The management always sees every row of the apartment.**
- **Before 2.73:** a card without "Lives here from" sees every month of the apartment, a previous resident's too. So on 2.72 **fill in
  "Lives here from" for every new resident.**

### 7.4 Tracking
- **The building picture** shows per apartment: paid, reported, not paid, late or exempt. **From 2.73** each row also shows its own amount,
  and for a request by area the area it was priced by.
- **The resident** presses **"I paid"** on the page, and may add a short note of up to 140 characters. Only the treasurer and the
  management company see it.
- **The treasurer or the management company** marks: "Approve the payment" (with the means and a reference, that is a receipt number and
  never a card number), "Exempt", or back to "not paid".
- **"Marking a payment as paid":** the resident reports and the treasurer approves (default), the treasurer only, or the report is enough.
- **Reminders on the page:** 3 days before the due date, on the day, and weekly after.
- **Export** to a file.
- **Delete or close:** a request where nobody paid, reported or was exempted can be deleted. Otherwise close it, and the rows are kept.
- **"Payments tab"** is a per-building setting. On a commercial site it is usually off.

---

## 8. Privacy requests

### 8.1 What the resident does alone
On the residents' page › **"My data"**:
- **"Ask for a copy of my data".** When the management prepares it, the copy shows on the page for **7 days**. The resident can view it and
  copy it in full. The copy does not hold the management's internal note or staff names.
- **"Ask to erase my data".**
- **Stopping WhatsApp** in the page's settings. Without the page too: a resident who answers the opt-out word on WhatsApp stops getting
  WhatsApp before the next send.
- **Disconnecting a phone** in "My phones".

### 8.2 Handling requests: the "Privacy" tab
Only the management company and the system administrator see this tab.
- **A copy request:** "Prepare the copy" puts the copy on the resident's page. "Download the copy" lets you hand it over. The download is
  logged.
- **An erasure request:** "Erase", then type **ERASE** and confirm. **An erasure cannot be undone.**
- **Decline,** with a reason: the requester could not be verified, some records must be kept, duplicate request, or another reason.
- **Who carries it out:**
  - a request the resident made on the page: any manager;
  - a request the management recorded on the resident's behalf: only **another** manager than the one who recorded it, or the system
    administrator;
  - **from 2.73:** a request that came in the week after a number change: not whoever changed the number. See 8.5.

### 8.3 What an erasure deletes and what stays
- **Deleted:** the name, the phone, the note, the inquiries and their conversations, the delivery rows of the building's messages to
  them, their payment reports, and the link sends. Every phone is disconnected.
- **Stays:** the apartment's payment rows with the treasurer's notes; service tickets opened from an inquiry, in the staff's wording; the
  activity log, without values. "Former resident" shows in place of the name.
- **Backups** made before the erasure keep the details until they are replaced. A restore from such a backup erases the resident again.

### 8.4 A request on a resident's behalf
For a resident without a smartphone, or one who came to the office.

**Recording it:**
1. In the "Privacy" tab press **"Request for a resident"**.
2. Search the resident by name or apartment.
3. Pick the kind: copy or erasure.
4. Pick how the request came: in person, by phone or in writing.
5. Tick **"Confirmed: the request came directly from the resident"** and press "Record the request".

**What happens next:**
- **The record:** the request is logged under whoever recorded it, with the time and the way. The management's list shows who recorded it.
- **A notice to the resident:** a card on the page's home, and by WhatsApp if they agreed. The notice names no staff member. The list shows
  whether the notice was posted, sent, failed, or not sent because the resident has no channel.
- **"I did not ask for this":** while the request is open, the resident can press it and confirm. The request is withdrawn, and the
  management sees that the resident cancelled it.
- **A week's wait for an erasure:** an erasure recorded on a resident's behalf waits **7 days** from the record. Only then another
  manager carries it out, after typing ERASE. An early attempt is refused and logged. Nothing is erased by itself. A copy does not wait.

**Fixed limits:**
- at most 3 records on the same resident's behalf per kind in 30 days;
- after "I did not ask for this": no record of that kind on their behalf for 30 days. The resident may still ask on the page;
- one WhatsApp notice per resident in 24 hours;
- **from 2.72** the limits belong to the person, not the card: they count over every card of the same number, a removed card too.
  Removing the card and adding it again does not reset them, and neither does a restore.

**Who changes what:** only the system administrator changes the wait (0 to 30 days) and the notice to the resident. The screen warns when
they are shortened or turned off.

### 8.5 A number change on a card (from 2.73)
**Why:** a new number on a card may belong to another person. Whoever holds the new number gets the card's sign-in to the page.

**What happens when the management writes a new number on an existing card** (also on 2.72): the paired phones are disconnected, the
WhatsApp consent is reset, and the card's open privacy requests are withdrawn.

**The watch week (from 2.73):**
- **When it starts:** when the management writes a **new** number on an existing card, or adds a number to a card that had none. A name or
  role change, removing a number, and a new card open no week. An import never changes the number of an existing card, so it opens none.
- **A copy or erasure request in that week,** from the page or on the resident's behalf, waits until the week ends. A copy too.
- **Whoever wrote the number does not carry the request out.** Another manager or the system administrator does. This stays so after the
  week ends.
- **The card's earlier inquiries are hidden** from the new number for the whole week. Inquiries the new number opens show as usual.
- **"Same resident":** another manager, not whoever wrote the number, can confirm on the card that it is the same person. The earlier
  inquiries then show again. **The confirmation does not shorten the requests' wait.**
- **A notice to the previous number:** if the previous number agreed to WhatsApp and a WhatsApp number serves the residents' messages, a
  fixed message is sent to it: "The number on your card was updated. If you did not ask for this change, contact the management." It
  carries no name, building or link. At most one per card in 24 hours.
- **On the card** the line "Privacy requests watched until ..." shows. In the card form, when a new number is typed, it says "A number
  change opens 7 days of watch over privacy requests."
- **The week's length** is fixed at 7 days. It is not a setting.

**A new resident in the apartment? Do not replace the name and number on the old card.** Remove the previous resident's card and add a new
one. A card handed to another person hands them its history.

### 8.6 How long data is kept
The product deletes old data once an hour. In the "Privacy" tab › "Data retention" you see the values and what is about to be deleted now.

| What | How long (default) | From |
|---|---|---|
| Messages | 12 months | the send |
| Inquiries, with photos | 24 months | the close |
| Payments | 24 months | the request's close |
| Activity log | 24 months | the row |
| Number reveals and exports | 36 months | the row |
| Link sends | 12 months | the send |
| A former resident | 30 days | the removal |
| A paired phone not seen | disconnected after 180 days | last seen |
| Sign-in attempts | 24 hours | the attempt |

- **Who changes it:** the management company, in **Settings › Tenant Relations › Privacy and retention**.
- **Floor:** the system administrator sets it. Default: 6 months, and 7 days for a former resident.

### 8.7 Backups and restore
- **The residents' data is in the system backup.** So the backup is as sensitive as the residents' list, and the backup screen says so.
- **Not in the backup:** paired phones, codes and the gate's settings.
- **After a restore:** every resident signs in again with number and code. A resident erased after the backup was made is erased again.
- **From 2.73:** a resident who left after the backup was made is removed again by the restore, and does not come back as an active one.
- **A very old backup** (older than the activity log's period, 24 months) or a restore to a new installation may bring erased residents
  back. After such a restore, go over the erasures carried out since the backup's date and record an erasure request again for every
  resident who came back. **To avoid it: do not keep backups longer than the activity log's period.**

### 8.8 Every view is logged
- **Phone numbers** are shown masked. **"Show"** reveals the full number for 20 seconds and is logged.
- **Also logged:** every export of a file or a log, and every manual join code.
- **There are caps** on reveals per user per minute, and on searches by a whole phone number.

---

## 9. The privacy notice link (from 2.73)

**What it is:** the address of the management company's privacy notice. The product does not host the notice; it shows a link to it.

**Where it is set:** Settings › Tenant Relations › **"Resident page and invitation"** › **"Privacy notice link"**. The management company
changes it.

**The rules:**
- only an `https://` address, in plain Latin characters, up to 200 characters. Anything else is refused with an explanation; the product
  never silently "fixes" an address;
- **one address for the whole installation,** not per building;
- an empty field: no link is shown.

**Where the resident sees it:**
- **on the residents' page sign-in screen:** a small "Privacy notice" link under the form. It opens in a new tab;
- **on the printable sheet** of the building's link: the last line "Privacy notice:" and the address;
- **not** on the screens after sign-in.

**Before filling it in:**
1. Prepare the notice. A draft template is in this folder: `RESIDENT_PRIVACY_NOTICE_TEMPLATE_EN.md` (Hebrew:
   `RESIDENT_PRIVACY_NOTICE_TEMPLATE_HE.md`). **Counsel must review it before it reaches residents.**
2. Publish it at a stable `https` address, for example on the management company's website. **To check:** where to host the notice for a
   site that has no website.
3. Make sure the building's settings, for example "What the committee sees", match what the notice says.

**Before 2.73:** there is no link on the page. Hand the notice to residents on paper, or hang it in the lobby beside the QR sheet.

---

## 10. Demo mode

**What it is:** the whole product runs on a separate database with invented data, to show it to a prospect. The real data is not opened
for writing during the demo.

**When to use it:** to show a management company or a committee what the module looks like, **before** real residents are entered.

**Where:** Settings › Readiness and handover › Readiness › **"Demo mode"**. Pick a data set (private home, office or shop), a scenario
(normal day, cameras offline or new installation), and a length: 1, 4 or 8 hours, or up to 24 hours.

**Who starts it:** only a holder of the permission "start demo mode". It is in no built-in role; the system administrator grants it in a
custom role.

**Tenant Relations in the demo (from 2.73):**
- the module is on in the demo, with three buildings, floors and units, and one vacant unit per building;
- 15 example residents, a chair and a treasurer among them; the names are marked as examples, half in Hebrew and half in English;
- 5 inquiries in every state, 3 sent messages, and 3 payment requests with paid, reported and unpaid rows;
- the scenario "new installation": the module is on and empty, to show the set-up from the start;
- **phone numbers** in the demo come only from a range reserved for fiction (+1 202 555 0100 to 0199). Any other number is refused, on a
  card and in an import;
- **nothing is sent:** no WhatsApp message and no sign-in code. Links and codes show as "not sent";
- **when the demo ends** all its data is deleted. The real database never gets a row.

**Good to know:**
- **Run a demo on the installer's own demo server, not on a live site.** During the demo the whole product, for every user, works on the
  invented data. Every user sees that a demo is running.
- **To check:** what real residents who are signed in to the page see during a demo on a live site. The assumption is that they are asked
  to sign in again.
- Actions on cameras, doors and devices are blocked. The demo ends by itself, and a restart ends it.
- **Before 2.73:** the demo has no Tenant Relations data.

---

## 11. When a resident leaves

### 11.1 Before they leave
- **If the resident wants a copy,** do it while their page still works: they ask in "My data", and the management prepares it. The copy
  shows on the page for 7 days.
- **If the resident wants an erasure,** they ask on the page, or the management records a request on their behalf (8.4).

### 11.2 Removing the card
- **"Remove resident card"** on the card, or a date in "lives here until". After that date the card is removed by itself, in the hourly
  pass.
- **At once:** the resident moves to "Former residents", their phones are disconnected, and messages are no longer sent to them.
- **There is no undo for a removal on the screen.** If a card was removed by mistake, add a new one.
- **After 30 days** their details are deleted by themselves. The building's records keep "former resident".
- **The apartment's payment rows stay** with the apartment, for the building's records.

### 11.3 Open requests of a resident who left (from 2.73)
- **An open copy** is withdrawn when the details are deleted, 30 days after the removal, as nothing is left to copy.
- **An open erasure the resident asked for on the page** is not lost. The product carries it out by itself in the hourly pass, with the
  same steps as a manager's erasure: the inquiries and their conversations, the delivery rows of the building's messages, and the link
  sends.
- **An erasure the management recorded on the resident's behalf,** or one that came in the watch week of a number change, stays open until
  another manager carries it out. The product never carries it out by itself.
- **Open inquiries** are closed as "resident left" when the details are deleted. From then on their normal retention runs.
- **Before 2.73:** an open erasure of a resident who left is withdrawn after 30 days. So on 2.72 **carry out an open erasure before
  removing the card.**

### 11.4 A former resident who asks for a copy or an erasure after leaving
- **From 2.73** the product accepts a request on a former resident's behalf, also after the card was removed. Only a manager of residents in
  the building records it. There is no week's wait and no notice, as the resident has no page any more. **Another** manager carries it out.
- **After the details were deleted** (30 days): a copy is refused, as nothing is left to copy. An erasure is still possible, and deletes
  what is left.
- **To check:** the "Request for a resident" screen of 2.73 cannot pick a former resident yet. The screen comes in a follow-up row. Until
  then, ask the system administrator.
- **Handing over the copy:** the management downloads the copy ("Download the copy") and hands it over in person, or to an e-mail address
  the resident gives at that moment. **To check:** this way waits for the owner's decision. The e-mail address is not stored in the product.

### 11.5 A new resident in the apartment
- **Add a new card.** Do not change the name and number on the previous resident's card.
- Fill in "Lives here from". On 2.72 this is required so the new resident does not see the previous one's payments (7.3).

### 11.6 A resident who moves within the building
- **"Moved to another apartment"** on the card. The phones and the file go with them.
- **From 2.73:** if "Lives here from" is earlier than the day of the move, it becomes the day of the move (7.3).
- To another building: first remove the card's extra units.

### 11.7 Electricity and water bills when a unit passes to another customer (from 2.79, not published when this was written)
- **One action, "replace the customer in a unit":** the account of who leaves closes the day before the entry, and a new account opens for
  who enters. The final bill is a draft until a person issues it.
- **A bill that was issued and not paid yet,** and covers days after the leaving: cancel it on the bills screen, then do the replacement.
- **Limit: a bill that was already paid.** The system has no credit, so the unit can pass only from the day after the paid bill.
  **Example:** a customer left on 14 September, paid the bill for the whole of September, and the replacement is recorded in October. The
  unit passes from 1 October. The entering customer gets no bill for 15 to 30 September, and the payment for these days is settled between
  the customers outside the system.
- **To avoid it,** record the replacement before the bill of the last month is paid.

---

## 12. What the committee sees

The committee works from a computer, with a user and a role for its building (1.3). From 2.74 a committee member can also work from the phone, in committee mode (12.2). The management company decides what the committee sees
beyond its role, in **Settings › Tenant Relations › "What the committee sees"**, per building if needed. A setting turned off takes the data
away from every committee member on the next request.

| What | Committee member | Chair and treasurer | Management company |
|---|---|---|---|
| Names, apartments, roles and page sign-in state | yes | yes | yes |
| **Phone numbers** | **yes, by default.** Masked; "show" is logged. Can be turned off | as a committee member | yes |
| WhatsApp consent, residence dates, language, internal note | no | no | yes |
| Adding, editing and removing cards; sending the link | no | no | yes |
| The building structure | no | view only | edit |
| Sending messages | yes; can be turned off | yes; can be turned off | yes |
| An urgent message | no, by default | no, by default | yes |
| Who read a message | counts only | counts only | names |
| Inquiries | only those addressed to the committee | only those addressed to the committee | all |
| Who paid | no, by default; can be opened | yes, including marking paid | yes |
| The resident file | basic; can be widened | as a committee member | full |
| Exporting files and logs | no, never | no, never | yes |
| Privacy requests | no | no | yes |
| Cameras, devices and operator screens | no | no | only with separate permissions |

**Important:** by default the committee sees residents' phone numbers. **Decide before you start:** either write it in the privacy notice, or
turn it off.

### 12.1 Committee and permissions: who is on the committee (from 2.74)
The tab "Committee and permissions" ("Representatives and permissions" on a commercial site). Three columns on a computer and three steps on a phone, with no scrolling.
1. **The committee's members:** "Add a member" from the building's cards (search by name or unit), as member, treasurer or chair. A member can be suspended, resumed, ended and have the role changed. "Recently done" lists what was done.
2. **What it may do:** the building's committee settings in groups. A setting this user may not change is locked and says who may.
3. **Items the committee may change:** see 12.3.
4. **A "committee" label on a card is a label only.** Only a membership grants anything. After the upgrade no card is a member and no phone is approved.
5. **Phones:** a member's dialog lists the phones paired to the card's number: "Approve" or "Decline" a waiting phone, "Revoke approval" for an approved one. No phone is paired until the member signs in to the residents' page.
6. **A membership follows the card:** a new number on the card suspends it and revokes the phones' approvals. A move to another apartment, the card's removal or the floor's move to another building ends it. After a backup restore every live membership is suspended, and phone approvals are never in a backup: approve them again.

### 12.2 Committee mode on the residents' page (from 2.74)
Off by default. Turn on "Committee mode in the app" for each building (group "What the committee sees", or on the committee screen).
- **Who sees it:** an active member, on a phone the management approved, in a building where the setting is on. By default "Phones in committee mode" is "Approved phones only". The system administrator can choose "Any paired phone of a member".
- **What the tab holds:** inquiries addressed to the committee (reply and close; the resident sees "the committee", never the member's name), "I paid" reports to approve or send back (by default the chair and the treasurer only), and a message to the whole building after a preview and a second press. The message is never urgent and never on the notice board.
- **Cap:** "Messages from the phone a day", 2 per building by default.
- **Links in a message:** "Links in a committee message from the phone" is on by default. When it is turned off, a message with a web address is refused at the preview and again at the send, with nothing sent and nothing counted against the cap.
- **No answer carries a phone number,** and nothing of this mode is kept on the phone. It needs a connection.
- **A condition that goes** (the membership, the phone's approval, the setting) closes the tab at the next request.
- **A member of several buildings (from 2.75)** picks the building on the page. Every request goes to the chosen building only, with the member's role there.
- **A photo in an inquiry for the committee (from 2.75)** shows in the conversation on the phone. It is not kept on the phone, and is dropped from memory when the screen is left.
- **A phone not approved yet** can ask the management for approval.
- **Step-up:** while it is on (Settings › Users and permissions › "Two-step verification" › "Confirm before sensitive changes", off by default), adding a member, resuming, raising a role and approving a phone ask for a fresh confirmation. Suspending, lowering a role, ending and revoking ask nothing.

### 12.3 Schedule values for the committee (server side from 2.74, screens from 2.75)
Off by default ("Schedule changes by the committee": "Off", "At once, with undo" or "With the management's approval").
1. **The system administrator exposes a value** in the third column of "Committee and permissions", in three steps: **what** (a schedule the server offers; alarm, siren, lock, script, scene and helper schedules are never offered), **the bound and the names**, and **the server's check** with warnings in words: a plain relay, a protected device, a door or gate, a change that may lower security, a schedule that is off and a device in another building.
2. **A plain relay** is exposed only after a confirmation that it drives no lock, siren or gate. The server checks the confirmation and records who gave it and when.
3. **The management** approves, declines (with a reason) or undoes the last change. A change that may lower security asks for an explicit confirmation. A door, a gate, a protected switch and a disabled schedule always wait for a manager. A request nobody approved within 24 hours expires.
4. **A committee member on the phone:** for a member who may (by default the chair), a schedule changes row. Each exposed value is on a screen of its own, with less and more keys that stay inside the bound and on the step, and the changes left today (4 by default). Before sending it shows from and to, and whether the change waits for approval or is made right away. By default only from the residents' app, with an undo window of 24 hours.
5. **An unknown outcome** is settled by a read and never sent again. When an unknown outcome, or an answered edit, left a disabled schedule enabled, the exposed value stops and the request does not count as done.
6. Every write passes the step-up check while step-up is on.

**To check:** 12.2 and 12.3 were written from the code and the change notes. They were not tried on a real phone or device.

---

## 13. A short check before inviting residents

- [ ] Version 2.75.0. It holds the watch week, the handling of a resident who left, the privacy notice link, the committee, the lobby poster, Arabic and Russian and the pairing holds warning.
- [ ] The lobby poster was printed after the link was final, and hangs at every entrance.
- [ ] If committee mode is used: one member is added, the phone is approved, and the tab opens on that phone.
- [ ] At least two managers handle privacy, or one manager and the system administrator.
- [ ] It was decided whether the committee sees phone numbers, and the decision is written in the privacy notice.
- [ ] Counsel reviewed the privacy notice, it is published at an `https` address, and its link is set (chapter 9).
- [ ] Every "yes" in the WhatsApp consent column has a source, for example a signed form.
- [ ] On the system health page: "Residents' gate" is open and "Public pages hostname" is fine.
- [ ] One test resident is paired: the link opens, the code arrives, and the sign-in works.
- [ ] A number that is on no card gets exactly the same screen, and no code is sent.
- [ ] Links are sent floor by floor.

---

## 14. Common problems

| What happens | What to check |
|---|---|
| The resident got no code | 1. The number on the card is right. 2. The resident did not refuse WhatsApp: if so, a manual join code is needed. 3. A WhatsApp number is connected. 4. The code limits were not reached. 5. The number is not paused: from 2.73 the card has "Lift the pause". 6. Their network did not hit the limit: an orange warning on the system health page |
| "This link is no longer valid" | The link was replaced. Send or print the new link |
| The page does not open at all | System health › "Residents' gate". The sentence says what is missing: the gate is off, the add-on option is off, the public listener is not running, or a reserved path |
| At sign-in a 403 error with `cross_site` (from 2.73) | The request came from another hostname than the page's. Usually an old tunnel route, or a link on an old hostname |
| A resident did not get the link by WhatsApp | The send screen's "cannot receive" group gives the reason. Usually missing consent. Give them a printed sheet |
| A resident's second phone does not get in | If "Another device waits for approval" is on, the phone is waiting. From 2.73 approve it on the card. On 2.72 leave the setting off |
| A resident "disappeared" from the page after some weeks | The browser sign-in ended: 30 idle days or 90 days in all. The resident signs in again |
| After a restore no resident is paired | Expected. Every resident signs in again |
| A privacy request "waiting until ..." (from 2.73) | The card's number was changed recently. Wait for the end of the watch week; another manager carries it out |
| An orange "Repeated pairing holds" warning on the system health page (from 2.75) | The pairing of the same resident card was held several times in a short while. Someone else may be asking for codes for the resident's number. On the resident card check and resume the pairing, or change the number. The warning clears when the pairing is resumed or the holds leave the window |
| A committee member does not see the committee tab | Check in order: the membership is active (not suspended), the phone is approved, "Committee mode in the app" is on for the building. A number changed on the card suspends the membership |
| The poster is not made | There is no public https address (check in 1.4) |
| A new resident sees a previous resident's payments | On 2.72: fill in "Lives here from" on their card. From 2.73 this does not happen |

---

## Sources (for the team)

- The module's design: `docs/changes/CR-TENANTS-2690.md`. The gate's security and privacy: `docs/security/TENANTS_RESIDENT_GATE.md`.
- Setting up the gate (from 2.73): `docs/ops/TENANTS_GATE_SETUP_HE.md`.
- In 2.72: `docs/changes/TENANTS-PRIVACY-BEHALF-HARDEN-2720.md`.
- In 2.74 and 2.75: the `docs/changes/` notes of the TENANTS-COMMITTEE-* and TENANTS-LOBBY-POSTER-* rows, TENANTS-UNIT-KIND-PARKING-2740, TENANTS-IMPORT-TEMPLATE-2740, TENANTS-GATE-PAIR-HOLD-ALERT-2750 and TENANTS-RESIDENT-LANG-AR-RU-2750.
- Arriving in 2.73: the `docs/changes/` notes of TENANTS-PAY-BY-SIZE-2730, TENANTS-MOVE-START-DATE-2730, TENANTS-PAY-NO-DATE-START-2730,
  TENANTS-PRIVACY-PHONE-SWAP-2730, TENANTS-PRIVACY-DEPARTED-2730, TENANTS-PRIVACY-NOTICE-LINK-2730, TENANTS-DEMO-2730,
  TENANTS-IMPORT-SAME-FILE-UNITS-2730, TENANTS-CARD-DEVICE-BUTTONS-2730, PUBLIC-ORIGIN-SPLIT-2730 and GATE-PUBLIC-HARDEN-2730. They are on the
  rows' branches and reach the repository with the 2.73 train.
- This guide's change note: `docs/changes/TENANTS-LAUNCH-KIT-2730.md`.
