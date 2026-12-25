# Customer card: electricity, water and residents in one place (2.79)

Source: original (English edition of `docs/user-guide/he/54-customers_HE.md`)

> For the system administrator, the management company and whoever handles the bills. **The feature is off after the update**; the
> system administrator turns it on. Written from the code and the texts of the screens before the release. It was not checked against a
> live system, and there are no screenshots yet.

## What it is

Until now the same person or business was registered several times: as an electricity customer, as a water customer and as a resident of
a unit. The **customer card** joins them: units, contacts, bills, usage and inquiries. A customer created in one of the places appears in
the others too.

A few words used on this page:

- **Customer:** an apartment or a business, not each person. A couple living together is one customer with two contacts.
- **Customer number:** given when the first account is opened. Until then the card says "No customer number yet".
- **Unit:** an apartment, a shop, an office, a whole floor, a storeroom, a parking space or any other name. See `56-unit-types_EN.md`.

Passing a unit from one customer to another has its own page: `55-customer-turnover_EN.md`.

## The switch: on and off (system administrator)

**Where:** Settings › Tenant Relations, group "General", with no single building selected. The row is called "Customer card" and only
people with `system.configure` see it. On a commercial site the category is called "Publishing".

1. Turn on "Customer card". It is saved at once; there is no save button.
2. The link "Match the existing customers to the residents" appears. That is the next step, see "Matching the existing customers" below.

**What happens when you turn it off:** the screens go back to what they were, and the data is kept. Turn it on again and the cards are
back. One thing does not go back: a unit that already passed to another customer. The account of the customer who left stays limited to
their own days, also while the switch is off.

**Turning it on changes no bill, no resident and no phone.** No customer is linked to a resident until somebody approves it.

## How do I... (whoever handles the bills)

### Find a customer

1. Infrastructure › Electricity meters › **Customers**.
2. "Search customer": by name, customer number or place.
3. Filter: "All", "Owing", or "No unit" with their number.
4. Press a customer and the card opens.

A customer who was not matched yet opens in the form that was always there, with "This customer is not linked to a unit yet." and the
link "Go to matching".

### Read the card

At the top: the name, "Business" or "Private person", the customer number, since when they are a customer, phone and email. Below: how
much is to pay, the electricity and water usage, and how many inquiries are open. Then the parts:

| Part | What it shows | What you can do |
|---|---|---|
| "Units" | Every place and since when. A place they left is marked "Ended". Under a unit that passed on: "Turnover of" and its date | "Unit": add another place. In the turnover row: "Undo the turnover" and "Choose the next customer" (`55-customer-turnover_EN.md`) |
| "Contacts" | Who is registered in their units and how to reach them: "In the app", "WhatsApp only" or "No contact channel" | "Contact": choose who is a contact and who "Receives bills". After a customer turnover it can say "Receives bills up to" a day. "Remove the limit" opens the next bills to them again |
| "Bills and payments" | Electricity and water bills, and charges of the house committee. "To pay", "Late" or "Paid" | Open a bill. With no bill at all: "Open an electricity account" |
| "Usage" | A chart for each meter: "24 hours", "30 days" or "12 months" | "Full usage" |
| "Inquiries" | Their inquiries, "Open" or "Handled" | Open the inquiry |

- A computer shows everything on one screen. A tablet has three tabs: "Units and people", "Bills and usage" and "Inquiries". On a phone
  each part opens on its own, and "Back to the card" returns.
- **"Late"** follows only the due date stored on the bill. A bill without one is "To pay".
- Drafts and cancelled bills are not on the card. They stay on the bills screen.
- Inquiries and committee charges are shown only for the days on which the customer held the unit.

### Download a bill in English

From version 2.81: open an issued bill, electricity or water, and press **"PDF in English"** beside "Download PDF". The amounts and the readings are the
same, and the top of the file says that it is a translation for convenience. **The Hebrew bill counts.** Names, addresses and notes are printed as they
were written. A resident downloads both files from the page of the bill.

### Correct the details

"Edit" at the top of the card. For a customer with a number, the form that was always there opens over the card, with every field and
"Delete customer". For a customer without a number, a short window opens: "Customer details". **A bill that was already issued does not
change:** it keeps the details it was issued with.

### Delete a customer

"Edit", then "Delete customer". A customer who has an account is not deleted. Bills that were issued stay.

- Their stays in the units end, and they leave the lists. The unit is free from today.
- Residents are registered with them? They stay the residents' customer, with no accounts. A new account, from the card or from the creation
  form, gives them the same customer number again.

### Add another unit

1. On the card, in "Units", press "Unit". "Another unit for the customer" opens.
2. Choose a floor and a unit, or "The whole floor", and the day in "From".
3. "Add".

The day matters: "Bills, inquiries and house committee charges from before this day belong to whoever was there before."

### Correct the start date

1. On the card, in "Units", press the calendar icon. On a tablet and a phone it also says "Start date". "Correct the start date" opens.
2. When the customer has several places, choose one in "Which place". Enter the right day in "The customer's first day".
3. "Save". The customer's accounts and usage start on this day.

- **A bill was already made for these days?** The date does not change, and the screen says which bill is in the way, with a link to it.
  A draft stops it too.
- **The customer has more places?** The screen may ask which accounts belong to this one. Mark them and press "Save" again.
- **The day was set by a turnover?** Undo the turnover and make it again, see `55-customer-turnover_EN.md`.

### Separate a customer who was matched by mistake

1. At the top of the card, beside the customer number, press "Not the same customer?".
2. The screen shows what "Stays on this card" (the units, the contacts and the inquiries) and what "Goes to a separate customer" (the
   number, the bills, the readings and the meters).
3. Enter the "Name of the customer who stays in the unit" and press "Separate into two customers".

No bill, reading or inquiry is deleted, and each side gets back the details it had before the match. A phone, email or address that you
changed after the match stays with the customer of the bills, so check them on both cards afterwards. Whoever was marked "Receives bills"
stops receiving them, and the system does not suggest joining the two again. A customer who was part of a turnover with accounts is not separated before that turnover is undone.

## Creating a customer: three places, one customer

| From | The button | What opens |
|---|---|---|
| Infrastructure › Electricity meters › Customers | "+ New customer" | The "New customer" form |
| Infrastructure › Water › Customers | "New customer" | The same form |
| Tenant Relations › Residents | "New resident card", or "Add resident" beside the unit | The resident's form, with the customer at its bottom |

### From electricity or water

1. **"The customer":** choose "Business" or "Private person" and enter a name. A phone and a tax number help the system recognise a
   customer who already exists. The other fields are under "Customer number, address and notes".
2. **"Where":** "Unit", "Several units", "Whole floor" or "No unit". Choose a floor, and the day in "From". A taken unit shows the
   name of its customer.
3. **A resident already registered in the unit** appears with the question "Is this the customer?". One press links them, and no second
   resident card is created.
4. **"Open an account on the meter?"** appears when the unit has a free meter. Tick "Open an account" and choose a tariff. If there is no
   tariff yet the screen says so, and you open the account later. The day in "From" is in the past? The screen says for which days a bill
   has to be made by hand after saving.
5. At the bottom, after "Creates:", you see exactly what will be created. Press "Create customer". Everything is saved together, or
   nothing is.

On a phone the same form is split into steps, with "Next" and "Back". After saving, the customer card opens, from electricity and from
water alike.

Chose "No unit"? The customer is marked "Not tied to a unit", and can be tied to one at any time from their card.

### From the residents

Fill in the resident card as usual. The customer is below the fields:

- **No customer in the unit:** a new customer is created together with the resident.
- **One customer:** the resident joins them. "The same customer, with one more contact."
- **Several customers:** the screen asks "Which customer is this person with?".
- **The resident replaces the previous customer:** choose "A new customer instead", then "Continue to the turnover". This is offered
  only when the unit has one customer, and only to people who may replace customers. See `55-customer-turnover_EN.md`.

Finish with "Create the card".

### "Is this the same customer?"

When the details look like an existing customer, the system stops before saving and shows "What you typed" beside "Existing customer".
A detail that is equal is marked "Same".

- **"Yes, the same customer":** they also get the new place, and no second card is created. A detail they did not have is added, and one
  that is different stays as it was.
- **"No, another customer":** a separate customer is created. Several similar customers? The screen goes through them, and the separate
  customer is created only after all of them were shown.
- **Closing the window:** nothing is saved.

Tax number, phone and name are compared. "Ltd" at the end of a name makes no difference.

## Matching the existing customers (once, after turning it on)

The customers of the bills and the residents are already registered, but the system does not know who is who. The matching screen
suggests, and you approve.

1. Infrastructure › Electricity meters › Customers › **"Match to residents"** (on a phone "Match"), or the link beside the switch.
2. Start with the first group, **"Sure"**: two details or more are the same. Mark them and press "Approve" with the number of marked
   ones. They are saved together.
3. Go on to **"To check"**: only one detail is the same, or one is different. Go one by one and press "Same customer" or "Not the same". Whoever got "Not the
   same" is not suggested again.
4. **"No match"**: no detail is the same. Press "Choose a unit", or "No unit" (an antenna on the roof, for example).

Each suggestion says why it was made: "Same phone", "Same tax number", "Same name" or "Same unit". "What approving does" lists what will
change.

**No detail is lost:** a phone, email, tax number or address that only the resident has is added to the customer of the bills. When the two
sides have the same detail written differently, the screen shows both, and the one of the bills stays. Whoever needs the other one corrects
it on the card after approving.

**What approving does not do:** it changes no bill, and it shows no bills to the resident.

**A match was approved by mistake?** See "Separate a customer who was matched by mistake" above.

## A unit with several customers

Two businesses in one office, or two partners who each get their own bill:

1. Create the second customer from electricity or water (not from the residents screen), and choose the same unit.
2. The screen says that another customer is already registered there. Tick **"They are both there together"**.
3. "Create customer".

From now on:

- The residents screen shows the first customer over the list of residents, and the others after them with "Also in this unit". Each has a
  link to their own card.
- The list of units shows one name, then how many more there are.
- Each customer has their own bills. One meter belongs to one account, so a shared meter is divided outside this screen.
- For a new resident of the unit, the screen asks "Which customer is this person with?".
- When one of them leaves, only that one is replaced. The others stay.

Without the tick "They are both there together" the system does not add a second customer. It offers to replace the one who is there.

## Removing or merging a unit that has a customer

On the "Building structure" screen:

- **Removing:** the screen says the customer's name and asks. After you confirm, the unit is removed and the stay there ends. An active meter
  or an account there? Replace the customer first, so that there is a last reading.
- **Merging:** the customer moves to the unit that stays. Units of two different customers are not merged, and the screen says who is
  registered in each.
- **"Quick start" and the copy of a floor** leave a unit that has a customer in place.

## Who sees what

Permissions are checked on the server, for each part on its own. A part you have no permission for is not on the card. Whoever holds one
side only sees that side only.

| What | Permission |
|---|---|
| The list of customers in electricity | `energy.bills` or `energy.manage` |
| The list of customers in water | `water.bills` or `water.manage` |
| The card of a customer | `energy.view` or `energy.bills`, or `tenants.view` in a building where they have a unit |
| Electricity bills, water bills | `energy.bills`, `water.bills` |
| Electricity usage, water usage | `energy.view`, `water.view` |
| Phone and email | `energy.manage` or `energy.bills`, or whoever may see phone numbers in a building the customer is in. After they left all of them: in the last one |
| Billing address and tax number | `energy.manage` or `energy.bills` |
| ID number of a private person | `energy.manage` |
| Contacts | `tenants.view` in the building |
| Committee charges, inquiries | The building's payments and inquiries permissions |

Whoever has only the residents permission sees the line "Some details are not open to you" on every card. It is the same for every customer,
and does not say whether this one has bills.

The "Customers" tab opens to whoever sees bills (`energy.bills` in electricity, `water.bills` in water), and also to whoever manages them
(`energy.manage`, `water.manage`). Someone who manages without seeing amounts creates and matches customers, and no amount is shown to them.
While the "Customer card" switch is off, the tab opens only to whoever sees bills, as it always did.

| Action | Permission |
|---|---|
| Turning the switch on and off | `system.configure` |
| Creating a customer from electricity | `energy.manage` |
| Creating a customer from water | `water.manage`, while the water module is on |
| Creating a resident card with a customer | `tenants.manage` in the building |
| Editing a customer | `energy.manage`. Phone and email: also `tenants.manage` in every building they are in |
| Correcting the start date | `energy.manage`, or `tenants.manage` in the building while the installation has no customer of the bills |
| Separating a customer who was matched by mistake | `energy.manage`, and also `tenants.manage` in the building |
| Adding a unit | `energy.manage`, or `tenants.manage` in the building |
| Choosing contacts | `tenants.manage` in the building |
| The mark "Receives bills" | Also `energy.bills`, and while the water module is on also `water.bills` |
| Matching | `energy.manage`, and also `tenants.manage` in the building |
| Customer turnover, and undoing it | `tenants.manage` in the building, `energy.manage` and `energy.bills`. With a water account: also `water.manage` and `water.bills` |

**Of the built-in roles** the system administrator and **"Customer management"** (2.80) hold both sides. "Customer management" opens every
action in the table except the switch and creating a resident card. The holder adds and edits customers, matches them with residents, changes
the customer of a unit, opens electricity and water accounts with a tariff chosen by its name, prepares and issues bills, and marks them
as sent. It stays closed for deleting a customer or an account, for registering a new resident, for marking a bill as paid, voiding or correcting it,
for automatic issue, and for tariff prices, meters, settings, roles, cameras and doors. While the customers are switched off it opens nothing here. Somebody to whom all the pages of accounts, bills and customers are closed, of
the electricity and of the water, only sees the residents and changes nothing. "Tenant Relations:
management company" has no electricity or water permissions, and the site administrator has no residents permissions.

**For one building (2.81):** "Customer management" is given for the whole installation, a site or a building, and for nothing smaller (2.80: the whole
installation only). Somebody who holds it for a building sees only the customers, units, accounts and bills of that building:

- An account belongs to a building when all its meters are placed there. An account that joins meters of two buildings is shown only to somebody responsible for both.
- A customer who is in two buildings is shown with the part of this building alone, and with a note that there are more places. Their details, first days, match and
  customer number are changed only by somebody responsible for all their buildings, also when one of the stays is over.
- A customer who has no place yet is shown to whoever is responsible for the whole installation, and to whoever created them.
- A meter without a place is offered only to whoever is responsible for the whole installation. An account over such a meter belongs to the building of its customer, when the
  customer is in one building alone. Place every meter in a unit or on a floor before giving the role for a building.
- A block in a building wins over a permission for the whole installation.

When the screen says "Somebody you may not see could already be registered here.", ask someone who may see it before creating another
customer.

## Two fixes on the residents' screens

They work also while the "Customer card" switch is off:

- **A mixed building:** the list of units on the "Residents and businesses" screen shows the whole number of residents of each unit. It used
  to be cut.
- **The resident form:** the fields "Role", "Message language" and "WhatsApp consent" now have a heading.

## Please note

- **The resident does not see bills in the app in this version.** The mark "Receives bills" is kept, and starts to matter when bills
  enter the residents' app in a later version.
- **The water screen** has the creation form and the same customer card. Its list is the table that was always there, and matching is opened
  from electricity. Whoever has only the water permissions goes on with the customer form of the water.
- **The card has no** entries or door permissions, and no messages that were sent to the customer.
- **The first day in a unit:** it can be corrected from the card as long as no bill was made for the days that change. Check it before saving.
- **Arabic and Russian:** the new screens are not translated yet.
