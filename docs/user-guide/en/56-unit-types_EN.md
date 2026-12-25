# Unit types: apartment, shop, floor, storeroom, parking, room and any other name (2.79)

Source: original (English edition of `docs/user-guide/he/56-unit-types_HE.md`)

> For the management company and the system administrator. Unit types always work, also while the switch "Customer card" is off.
> Written from the code and the texts of the screens before the release. It was not checked against a live system, and there are no
> screenshots yet.

## What it is

Not every unit is an apartment. One building can have apartments, shops, a whole rented floor, hotel rooms, storerooms and parking spaces.
Every unit has a **type**, and the type decides what it is called everywhere: "Room 304", "Shop 12A", "Parking 7". This name shows in the
building, on cards, in messages, inquiries, payments and exports, and in the residents' app.

**The types that come with the system:** Apartment, Unit, Shop, Office, Floor, Room, Storeroom, Parking. You can rename them, but not
remove them.

**"Vacant" is a state, not a type.** A vacant shop is still a shop. A vacant unit takes no resident card, and a unit with a card cannot be
marked vacant.

## How do I... (management company, in a building)

Needs `tenants.structure` in the building. Everything is in Tenant Relations › **Building structure**.

### Change the type of one unit

1. In "Edit", choose a floor and a unit.
2. In "Type", choose from the list. It is saved at once.
3. The button "Vacant" beside the type marks the unit as vacant, and another press takes it back.

### Change the type of several units

1. Go to **"Types"**, to "Change the type of several units".
2. Choose units. You can move between floors and the choice is kept, or press "Whole floor" or "Whole building".
3. Choose a type in "New type". In "State" choose "No change", "Vacant" or "Not vacant". You can change only one of the two.
4. Press "Change" with the number of units.

**All or nothing:** if one unit cannot change, no unit changes, and the screen says why.

### Set the type of units created from now on

In "Types", under "Type of new units": one type for the whole building, and another one for any floor that differs. For example the building
"Room" and the ground floor "Shop". Existing units do not change. It applies to units added by hand, by the quick start, and by an import
without a type column.

### Give a number or a name

The number is free text, up to 40 characters: 304, 12A, "Garden 2". Two units of one building can carry the same number only when their types
differ, for example apartment 1 and parking 1.

### Import a file with types

In the type column write the name of the type, singular or plural, or "vacant". A word the system does not know does not refuse the file. It
is listed under **"Unknown types"**, and for each word you choose one of:

- An existing type. A similar one is offered first, for example "Maybe Shop".
- "Create a new type". Shown only to people who may manage types.
- "A vacant unit (not a type)".
- "Without these rows".

Saving opens once every word has an answer. **An import does not change the type of an existing unit.** It warns, and leaves the unit as it is.

## How do I... (managing the list of types)

Needs `tenants.configure` for the whole installation. People who have it in one building only can read the list, not change it.

**Where:** Settings › Tenant Relations, group **"Unit types"**.

### Add a type

1. "New type".
2. **"Singular" and "Plural":** for example Clinic and Clinics, in Hebrew. A name has 2 to 24 characters and does not start with a digit.
3. **"Behaves like":** apartment, shop, office, storeroom or parking. Payments, messages and imports count by it. A clinic, for example, behaves
   like an office.
4. **"Icon"**, and if you want, the name in other languages. A language without a translation shows the Hebrew name.
5. "It will read:" shows the name with a sample number. "Save".

Up to 60 types can be added.

### Rename a built-in type

The pencil beside the type, then a new name. "Back to the original name" brings the old one back.

### Remove a type

The bin beside the type. If units have this type, first choose "The type that replaces it". Cards and payments do not change. A built-in type
cannot be removed.

### Choose how lists count people

At the top of the page: "Counts in lists". "By type" writes "2 residents", "1 business" or "2 residents and 1 business". A shop and an office
are a business, an apartment and a room are a resident, and a unit, a storeroom and a parking space follow the kind of the site. "One word" writes the
same word for everyone. The choice is saved at once.

## Floor: a type, or all the units on it

Two different things are both called a floor:

| The case | What to do |
|---|---|
| The floor is rented as one place, not divided | One unit of the type "Floor" |
| The floor has several units, all of one customer | Leave the units as they are, and choose "Whole floor" when you create the customer (`54-customers_EN.md`) |

In the second way, the customer can be replaced only on the whole floor together.

## Please note

- **After the update** existing units keep their type. On a commercial site a unit that got no other type is called "Unit", as before.
- **A unit that was marked vacant before the update** is called "Unit" until you choose a type for it, because its earlier type was not kept.
- **Restoring a backup of an old version:** the units get their type by the same rule as in the update, so on a commercial site they are
  called "Unit". In a restore that merges, only the units the backup added are touched.
- **Payment by type** counts by "Behaves like". Check before you change that value on a type that is in use.
- Arabic and Russian: the built-in types have names in both. For a type of your own you write the translation yourself.
