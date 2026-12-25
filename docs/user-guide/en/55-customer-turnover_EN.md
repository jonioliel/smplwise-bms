# Replacing the customer of a unit: who leaves, who enters and the final bill (2.79)

Source: original (English edition of `docs/user-guide/he/55-customer-turnover_HE.md`)

> For the management company and whoever issues bills. This is a part of the customer card (`54-customers_EN.md`), so it appears only
> while the switch "Customer card" is on. Written from the code and the texts of the screens before the release. It was not checked
> against a live system, and there are no screenshots yet.

## What it is

One resident leaves in the middle of the month and another one enters. Instead of closing an account, opening an account, moving
residents and signing phones out one by one, you do **one action**:

- Whoever leaves gets a final bill until their last day, and whoever enters is billed from their first day.
- Before saving you see exactly what will happen. Until you approve, nothing changes.
- It can be undone also after the window was closed, from the card of whoever left, as long as no bill of it was issued.

The bills, inquiries and usage of the customer who left stay on their own card. The one who enters does not see them.

## Who may do it

You need both sides: `tenants.manage` in the building, `energy.manage` and `energy.bills`. With a water account you also need
`water.manage` and `water.bills`. Of the built-in roles: the system administrator, and "Customer management" (2.80). Without permission the screen says
"No permission for a customer turnover".
The button is shown only beside a customer you may replace (2.81). A customer with one account over two buildings is replaced only by somebody responsible for both.

## How to open it

| From | How |
|---|---|
| The customer card | "Customer turnover" at the top of the card, and on a phone inside "Units". Shown when the customer has one place only, and it is a unit |
| Tenant Relations › Residents, in the unit | "Customer turnover" beside the unit's customer. This is the way for a customer with several units |
| The "New customer" form, when the unit you chose has one customer | "Continue to the turnover" |
| The form of a new resident who replaces the previous customer | "A new customer instead", then "Continue to the turnover" |

What you already typed in the form goes on with you.

## How do I... replace a customer

### Step 1: who, when and who enters

1. **"Last day"** of the leaving customer. This day is part of their bill. Without an hour, the latest day you can choose is yesterday, because
   a reading of the end of the day is needed.
2. **"First day of the next customer"**. Usually the day after. Did it happen in the middle of a day? See "A turnover inside a day" below.
3. **"Who enters":** "New customer", "Existing customer", or "Unit stays empty".
4. Residents of the unit who belong to no customer are listed under "Already registered in the place". Press whoever enters with the next
   customer.
5. "Preview".

**Empty days:** when there are days between the two, the screen says how many and which. Their consumption is on nobody's bill.

**Example:** the customer left on the 14th and the next one entered on the 15th. The first is billed until the 14th, included. The second is
billed from the 15th. One reading ends the first account and starts the second. If the next one enters only on the 20th, the days 15 to 19
are five empty days, not billed.

### Step 2: the preview

Nothing is saved yet. Check:

- **"Final bill"** for each account of whoever leaves: the period, the quantity, the sum and the closing reading. It is marked "Draft". If
  there already was a draft that ends on the last day, the new one replaces it, and the screen says so.
- **"New accounts"** for whoever enters: the same meters and the same price, with the opening reading.
- **"In the app":** who is signed out and who enters. A resident who also has another unit leaves this unit only. Beside everyone who
  leaves there is "Keep" or "Sign out".
- **A contact who stays in the place:** whoever moves on with the place has "Moves from the leaving customer" beside them, and whoever is
  a contact of both customers has "Stays with both". If they receive the bills of the one who left, those stay open to them only up to the
  last day. The screen says so before the approval, and there is nothing to mark. Undoing the turnover brings back what was before.

Does the customer hold more places? Mark which accounts belong to this one. The others stay with them.

### Step 3: approve

"Approve the turnover", or "Approve the leaving" when the unit stays empty. Everything is saved together, or nothing is. If somebody
changed something meanwhile, the screen asks you to look again before saving.

### Step 4: check the drafts

After "The turnover was saved." you see the drafts, each with its period and sum, and "Undo the turnover". Check the
figures, or press "Open draft" and check it on the bills screen. Closed the window? The turnover stays on the cards of both customers, see
"After the window was closed" below.

### Step 5: issue the final bill

The draft waits on the bills screen. It is not sent by itself: a person checks it and issues it. **While a bill of the turnover is
issued and not cancelled, the turnover cannot be undone.**

**The meter was quiet before the turnover (2.81):** the final bill ends at its last report. What was used from then until the turnover is on
nobody's bill, and the issue window says so twice:

- Before the final bill, while the meter is quiet: from what hour until what hour. It is better to wait for a report.
- Before the first bill of whoever entered, after the meter came back: how much was used in these hours, and the number of the final bill. A
  correction of it adds them to whoever left.

It does not stop the issue.

## When something stops it, or is missing

**Stops it:** you cannot approve until it is handled. Each reason says what to do.

| What it says | What to do |
|---|---|
| The last day is not over yet | Write the hour of the turnover too, or choose an earlier day |
| The measurements of that day are kept by the day only | Record the turnover without an hour, by midnight. This happens only when it is recorded more than two years later |
| A bill that covers days after the leaving was issued | "Open it", cancel it on the bills screen, come back and press "Check again". Or choose another day |
| A draft, or the draft of a correction, covers days after the last day | "Open draft", delete it, come back and press "Check again". The days until the last day go into the final bill. Or choose another day |
| That bill is already paid | The place can pass only from the day after the bill. The payment for the extra days is settled between the customers, outside the system |
| Another customer holds the place in this period | Choose other dates |
| The customer holds more places | Mark which accounts pass on |
| The billing card of whoever enters is closed | Choose another customer, or open the card again |
| Whoever enters already has an account on the same meter, and it cannot go on | "Open it", pause it, come back and press "Check again" |
| Two accounts of the leaving customer count the same meter | Pause the one that is not needed, and press "Check again" |

To avoid the case of a paid bill, record the turnover before the bill of the last month is paid.

**Missing:** you can go on, but only after you tick "I saw what is missing, go on without it".

| What is missing | What to do |
|---|---|
| A reading of the end of the last day, or of the first day | "Manual reading" |
| What was typed from the meter is far from the measurement | "Correct what was typed", or write a "Reason for the difference" |
| A resident card with the same phone is already in the building | Confirm that it is the same person, and the unit is added to that card. No second card is opened |
| The meter did not report until the end of the day | Go on, and the final bill ends at the last report. Or wait for the meter to report |
| A resident who belongs to no customer | "Link to the leaving customer" or "Link to the next customer". Without it their phone stays connected to the unit |
| Whoever enters already has an account on the same meter | That account goes on, and no second one is opened. Check that it is the right one |
| An account of the leaving customer is paused | It is closed without a final bill. To bill, activate it and press "Check again" |
| An earlier draft was not issued yet | "Open draft", and issue it. It is kept after the turnover too |
| Days that are on no bill, and the final bill does not cover them either | The screen says from which day to which day, one line for each stretch of days. Bill them separately. The same when there was no bill for more than a year: the final bill covers the last period only |
| The turnover was recorded late, and the first period of whoever enters is already over | After saving, press "Create a draft" beside the days that have no bill. You can also do it later, from the card of whoever entered |

### Every day of a meter is billed to one customer

The system checks this after the turnover too: a draft is checked again when it is issued or worked out again. When it has days that are not
its own customer's, it is not issued, and the screen says "The place passed to another customer, and this account covers only the days of its
own customer."

**An account does not pass to another customer by editing it.** When the account has days of its current customer, a change of the customer in
the form of the account is not saved. The screen says "This account has days of its current customer, so the customer is not changed here." and
what to do:

- Somebody else enters the place: "Customer turnover" on the card of the current customer.
- There is no place to turn over: issue the last bill of the current customer up to the day of the change, pause the account, and open a new
  account for the next customer from the day after.
- The customer was chosen by mistake and no bill was issued yet: delete the account and open a new one for the right customer.

Every other field is edited as before. While the customer card is off, this check does not run.

## A turnover inside a day (2.80)

Beside each date there is a field for the hour: **"Until (optional)"** and **"From (optional)"**. Without an hour everything goes by whole days, as before.

- Write one hour, and the other one is filled in. The day is split: until that hour it is the leaving customer's, and from then on the next one's.
  The two parts together are exactly the consumption of the day.
- The hour is written on both bills: on the screen, on paper and in the file.
- A turnover of today can be recorded too, after its hour has passed, and also one of a few days ago.
- The final bill can be issued on the day of the turnover, after its hour and after the meter reported (2.81). If it did not report yet, the
  screen says which meter. From the next day on, the bill can be issued without that reading too.
- A price is corrected after the final bill was issued? The new price is also for the hours of whoever entered on that day (2.81). The final
  bill does not change, also when it is corrected later for another reason.
- Was there time between the two? Write a different hour for each. The consumption of the time between them is on nobody's bill.
- On the night when the clock moves back, one hour comes twice. The screen asks which one is meant, "The first" or "The second".
- The measurements are kept by quarters of an hour. A turnover inside a quarter, for example at 14:05, divides the consumption of that quarter
  by the time. The bill says that this is an estimate, and of which quarter. At an hour such as 14:00 or 14:15 nothing is estimated.
- Was the meter replaced on the same day too? The bill of each customer shows the reading of the meter that was theirs. When the meter and the
  customer changed inside the same quarter of an hour, its consumption is divided by the time, so one of them may pay for a few minutes of
  the other meter. The two bills together are exactly what was measured.
- Was the meter replaced shortly after that hour, and its final reading was not typed? Both bills show the last reading that was received from
  the old meter. When it is from more than a quarter of an hour before, it is marked as calculated and not as a reading.
- Was the transformer ratio of the new meter entered wrong, and there already is a final bill for that day? Correct the ratio from that day (from
  version 2.81). The correction begins where the final bill ends, and the bill itself does not change. When the new meter also counted before that
  hour, look at the final bill: to correct it too, void it, correct the ratio, and issue it again.

**A reading from the meter:** in the preview, "Meter reading" opens "What the meters say". It is optional. The bill follows the measurement, and
the number you type is checked against it. A difference of more than one percent of the consumption of that day, or of more than 5 kWh (0.5 m³
of water), whichever is larger, needs a reason. The reason is kept with the turnover, and is shown on the card of whoever left.

**Example:** the turnover was on the 12th at 14:00. The final bill is "until the 12th at 14:00", and the first bill of the next customer
starts there.

## A resident card for whoever enters (2.80)

When a person enters, the preview offers to open a resident card for them, and the box is ticked. You can clear it. For a business a card is
opened only when you write the name of a contact person.

- **The card takes effect on the day of the entry.** Before that nobody can sign in to the app with it. The date is written beside the box.
- No message is sent and no joining code is made, and the card is not marked as one that receives bills. Each of these is done separately.
- Is there already a card with the same phone in the building? The screen offers to connect it, and no second card is opened. The unit is
  added to it, and the previous one stays.
- Undoing the turnover deletes the card only when nobody touched it since.

## The unit stays empty

Choose "Unit stays empty", then "Approve the leaving". Whoever leaves gets a final bill, no account is opened, and consumption is not
billed until somebody enters.

When somebody enters, open the card of whoever left. Under the unit it says "Nobody was chosen to enter yet.", with **"Choose the next
customer"**: the same meters and the same price pass to whoever enters. If you already know who enters, the same button is in the result
window at once.

You can also create a new customer in the unit, as in any vacant unit (`54-customers_EN.md`). If the meter is free, the form offers to open
an account on it.

## After the window was closed

On the customer card, in "Units", the row **"Turnover of"** with its date stands under the unit:

| On which card | What the row has |
|---|---|
| Of whoever left | "Undo the turnover" as long as it is possible, and the reason when it is not. For a unit that stayed empty also "Choose the next customer" |
| Of whoever entered | The date, and that the undo is done from the card of whoever left, without their name. When some days have no bill, also "Create a draft" |

On a phone the row is inside "Units". A unit that passed on several times shows its last turnover.

## A whole floor, and a shared unit

- **A customer who holds a whole floor:** the whole floor passes on together. Open the turnover from one of the units of the floor and choose
  "The whole floor". One unit cannot be taken out of it.
- **A unit with several customers:** each has their own button. Only that customer is replaced, and the others stay. The screen says their
  names.

## Undo

1. In the result window, or on the card of whoever left under the unit, press **"Undo the turnover"** and confirm.
2. The drafts and the new accounts are deleted, and the place goes back to the leaving customer. A draft that was replaced comes back.

**What does not come back** (the screen also says so before you approve):

- A resident who was removed, and their phones that were signed out. Open a new card for them in the unit, and they sign in again.
- A resident's card that moved to their other unit.
- A customer number that was already given.

**When it cannot be undone:**

- When a bill of the turnover is issued. Cancel it on the bills screen, and then the turnover can be undone. The cancelled bill stays in the
  list with its number.
- When the place or one of the accounts changed since.
- From the card of whoever entered. The undo belongs to the card of the customer who left.

## Restoring a backup after a turnover

In a restore that merges, **what is on record today wins**: a customer does not come back to a unit that already passed to another one. The
message of the restore says "not brought back, because something else is on record today:" and how many of each kind.

| The restore | What happens |
|---|---|
| "Merge" | A turnover that was undone does not come back. A draft over days of the next customer does not come back. A customer whose unit somebody else holds today comes back with their bills, without the unit, and an account on a meter that somebody else is billed for today comes back paused |
| "Replace", with a backup from before version 2.79 | The customers and the turnovers stay. The account of whoever left stays closed, and the turnover can still be undone |
| "Replace", with a backup of version 2.79 | Everything goes back to the day of the backup, the customers and the turnovers too. A turnover that was made after it is made again |

- Does a customer number in the backup belong to another customer today? When the customer of the backup has accounts, a restore that merges is
  refused as a whole. The screen says which number, and nothing is written. When there are no accounts, the customer comes back with the name,
  the details and the places, without a number, and the screen says how many came back this way.
- An issued bill comes back as it was in the backup, also when it was cancelled later. Check the bills of whoever left after the restore, and
  cancel again what has to be cancelled.

## Please note

- **The turnover issues no bill and sends no bill.** It makes drafts only.
- **A bill that was already issued does not change.**
- **There is no credit** for a bill that was paid.
- Every turnover and every undo is written to the audit log.
- Creating a new customer or resident does not remove an existing customer. Only a turnover ends a customer in a unit.
