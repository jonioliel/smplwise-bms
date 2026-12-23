/**
 * ELEC-ONE-PLACE-2780: what the electricity and the water screens can do today (2.77), one row for each ability. The table of
 * docs/changes/ELEC-ONE-PLACE-2780.md holds the same rows, and tests/elec-existing-abilities-2780.spec.ts claims each of them at a desktop, a tablet
 * and a phone.
 *
 * An ability may move, never disappear: a row whose control now lives elsewhere gets `moved` - where to, how a person gets there from the
 * same screen (`via`, a control of that screen), and why. The spec then looks for it there. Nothing else in the spec changes for a move.
 */
export interface Ability {
  id: string;
  /** The page of the product, in the words of its tab. */
  screen: string;
  ability: string;
  /** What the person needs; `energy.view` / `water.view` is the bare minimum of the screen. */
  permission: string;
  /** Under frontend/src. */
  code: string;
  moved?: { to: string; via: string; reason: string };
}

type Row = readonly [id: string, ability: string, permission: string, code: string];
const rows = (screen: string, list: readonly Row[]): Ability[] => list.map(([id, ability, permission, code]) => ({ id, screen, ability, permission, code }));

const V = 'energy.view';
const B = 'energy.bills';
const M = 'energy.manage';
const S = 'system.configure';
const WV = 'water.view';
const WB = 'water.bills';
const WM = 'water.manage';
const WA = 'water.ack';

export const ELECTRICITY: Ability[] = [
  ...rows('Electricity (the frame)', [
    ['EN-01', 'Electricity is a tab of Infrastructure and opens on the meters', V, 'shell/nav.ts, screens/infra-electricity.ts'],
    ['EN-02', 'One row of pages holds meters, accounts, bills and customers, and is a section of the tab settings (`infra.electricity`)', V, 'shell/nav.ts'],
    ['EN-03', 'Without the bills permission the bills and the customers are not in the row, and their address says that the permission is missing', V, 'screens/infra-electricity.ts'],
    ['EN-04', 'An address opens its page, account, bill, customer or meter directly', V, 'electricity/elec-routes.ts'],
  ]),
  ...rows('Meters', [
    ['EM-01', 'Four figures over the list: today, month to date, meters that report, meters that do not', V, 'screens/electricity/page-meters.ts'],
    ['EM-02', 'A table with the name, area and floor, reading, today, month to date, state and accounts of each meter', V, 'screens/electricity/page-meters.ts'],
    ['EM-03', 'Cards in place of the table, and the choice is remembered', V, 'screens/meters-page-base.ts'],
    ['EM-04', 'A phone shows the meters as rows with the reading, today and the state', V, 'screens/electricity/page-meters.ts'],
    ['EM-05', 'Search by the name of a meter, its sensor or its area; nothing found says so', V, 'screens/meters-page-base.ts'],
    ['EM-06', 'The areas by floor, with a count, narrow the list (a tree on a wide screen, a menu on a narrow one)', V, 'screens/meters-page-base.ts'],
    ['EM-07', 'On a site of several buildings a building filter narrows the list', V, 'screens/meters-page-base.ts'],
    ['EM-08', 'A meter opens from its row, by a click and by the keyboard, and the address keeps it', V, 'screens/meters-page-base.ts'],
    ['EM-09', 'A meter that does not report says since when', V, 'screens/electricity/page-meters.ts'],
    ['EM-10', 'The name of the sensor stands under a name that was given by hand', V, 'electricity/meter-name.ts'],
    ['EM-11', 'Add meters: a sensor is chosen by hand, with a search and the areas', M, 'electricity/meter-picker.ts'],
    ['EM-12', 'Add meters: a sensor that cannot be a meter is refused with the reason', M, 'electricity/meter-picker.ts'],
    ['EM-13', 'Add meters: several at once, a name for each, and a name that is taken is refused', M, 'screens/electricity/page-meters.ts'],
    ['EM-14', 'Without the manage permission nothing is offered for adding', V, 'screens/electricity/page-meters.ts'],
    ['EM-15', 'An empty list and a failed one say so, and a failed one can be tried again', V, 'screens/meters-page-base.ts'],
  ]),
  ...rows('Meter card', [
    ['EC-01', 'State, area and floor, current reading, last report, unit and the accounts that use the meter', V, 'electricity/meter-card.ts'],
    ['EC-02', 'The consumption chart: 24 hours, 30 days, 12 months', V, 'electricity/meter-card.ts'],
    ['EC-03', 'The lives of the counter: since when, the opening reading, the active one', V, 'electricity/meter-card.ts'],
    ['EC-04', 'The manual readings and the calibrations, and what each of them did', V, 'electricity/meter-readings.ts'],
    ['EC-05', 'Add a manual reading: time, value, note, and what it will do before it is saved', M, 'electricity/meter-card.ts'],
    ['EC-06', 'Undo a manual reading', M, 'electricity/meter-readings.ts'],
    ['EC-07', 'Calibrate: from a date, a factor and an offset, and what it will do before it is saved', M, 'electricity/meter-card.ts'],
    ['EC-08', 'Replace the meter: the closing and the opening reading, a note, and what it will do before it is saved', M, 'electricity/meter-card.ts'],
    ['EC-09', 'Pause the meter and resume it', M, 'electricity/meter-card.ts'],
    ['EC-10', 'Rename the meter; a name that is taken is refused', M, 'electricity/meter-card.ts'],
    ['EC-11', 'Remove the meter, after a question', M, 'electricity/meter-card.ts'],
    ['EC-12', 'Without the manage permission the card shows everything and offers no action', V, 'electricity/meter-card.ts'],
  ]),
  ...rows('Accounts', [
    ['EA-01', 'The accounts with the customer, the formula, the period, the consumption and the state', V, 'electricity/elec-account-list.ts'],
    ['EA-02', 'The amount so far and the last bill, only with the bills permission', B, 'electricity/elec-account-list.ts'],
    ['EA-03', 'Search by account or customer; nothing found says so', V, 'electricity/elec-account-list.ts'],
    ['EA-04', 'Cards in place of the table (a desktop and a tablet)', V, 'electricity/elec-account-list.ts'],
    ['EA-05', 'An account whose meter does not report is marked', V, 'electricity/elec-account-list.ts'],
    ['EA-06', 'A new account', M, 'electricity/elec-account-list.ts'],
    ['EA-07', 'An account opens from its row', V, 'electricity/elec-account-list.ts'],
  ]),
  ...rows('Account', [
    ['EP-01', 'Three parts: state, consumption history, bills', V, 'electricity/elec-account-page.ts'],
    ['EP-02', 'Four figures: consumption in the period, the day of the period, the forecast, and the amount so far (the daily average without the bills permission)', V, 'electricity/elec-account-page.ts'],
    ['EP-03', 'The working of the formula, meter by meter: opening and current reading, consumption, share, charge and the total', V, 'electricity/elec-account-page.ts'],
    ['EP-04', 'A meter that does not report is said on the account', V, 'electricity/elec-account-page.ts'],
    ['EP-05', 'The customer, with a way to the customer card', B, 'electricity/elec-account-page.ts'],
    ['EP-06', 'The price of the account, before and with VAT', B, 'electricity/elec-account-page.ts'],
    ['EP-07', 'The next bill', V, 'electricity/elec-account-page.ts'],
    ['EP-08', 'History: a chart of 12 or 24 periods and a table with the bill of each', V, 'electricity/elec-account-page.ts, electricity/elec-chart.ts'],
    ['EP-09', 'The bills of the account', B, 'electricity/elec-account-page.ts'],
    ['EP-10', 'Make a bill: the last period, the current one, or a range of dates', B, 'electricity/elec-bill-create.ts'],
    ['EP-11', 'Edit the account', M, 'electricity/elec-account-page.ts'],
    ['EP-12', 'Without the bills permission there is no money anywhere on the account', V, 'electricity/elec-account-page.ts'],
  ]),
  ...rows('Account wizard', [
    ['EW-01', 'Six steps: meters, formula, price and VAT, billing period, customer card, summary', M, 'electricity/elec-wizard.ts'],
    ['EW-02', 'Choose meters, with a search', M, 'electricity/elec-wizard.ts'],
    ['EW-03', 'The formula: ready ones, or built from meters, numbers and signs, with a sentence and a worked example', M, 'electricity/elec-formula-editor.ts'],
    ['EW-04', 'Choose a price, or make a new one on the spot', M, 'electricity/elec-wizard.ts'],
    ['EW-05', 'The billing period and the day it starts, with the coming periods', M, 'electricity/elec-wizard.ts'],
    ['EW-06', 'A new customer, or one that exists found by a search', M, 'electricity/elec-wizard.ts'],
    ['EW-07', 'The name, a summary, and how bills are made', M, 'electricity/elec-wizard.ts'],
    ['EW-08', 'An existing account is edited in the same steps', M, 'electricity/elec-wizard.ts'],
  ]),
  ...rows('Bills', [
    ['EB-01', 'The bills with the number, account, period, amount and state', B, 'electricity/elec-bills-table.ts'],
    ['EB-02', 'Narrow by state, with a count for each', B, 'electricity/elec-bills-list.ts'],
    ['EB-03', 'Narrow by month', B, 'electricity/elec-bills-list.ts'],
    ['EB-04', 'Search by number or customer; nothing found says so', B, 'electricity/elec-bills-list.ts'],
    ['EB-05', 'A bill opens from its row', B, 'electricity/elec-bills-table.ts'],
  ]),
  ...rows('Bill', [
    ['ED-01', 'The paper of the bill: number, customer, period, readings, total', B, 'electricity/elec-bill-paper.ts'],
    ['ED-02', 'Issue a draft, after a question', B, 'electricity/elec-bill-page.ts'],
    ['ED-03', 'Work a draft out again', B, 'electricity/elec-bill-page.ts'],
    ['ED-04', 'Delete a draft, after a question', B, 'electricity/elec-bill-page.ts'],
    ['ED-05', 'Correct the opening reading of a draft', M, 'electricity/elec-bill-page.ts'],
    ['ED-06', 'Mark as sent: how and when', B, 'electricity/elec-bill-page.ts'],
    ['ED-07', 'Mark as paid: how, when and a reference', B, 'electricity/elec-bill-page.ts'],
    ['ED-08', 'Correct an issued bill, with a reason', B, 'electricity/elec-bill-page.ts'],
    ['ED-09', 'Void a bill, with a reason', B, 'electricity/elec-bill-page.ts'],
    ['ED-10', 'The PDF of the bill; when it cannot be made the bill says so and it can be tried again', B, 'electricity/elec-bill-page.ts'],
    ['ED-11', 'The log of the bill, and a way to its account', B, 'electricity/elec-bill-page.ts'],
    ['ED-12', 'A time-of-use bill shows its split and its days', B, 'electricity/elec-bill-page.ts, electricity/elec-tou.ts'],
  ]),
  ...rows('Customers', [
    ['EK-01', 'The customers with the number, telephone, email and how many accounts', B, 'electricity/elec-customers.ts'],
    ['EK-02', 'Search; nothing found says so', B, 'electricity/elec-customers.ts'],
    ['EK-03', 'A new customer', M, 'electricity/elec-customers.ts'],
    ['EK-04', 'The card: name, number, tax number, address, telephone, email, notes', B, 'components/customer-form.ts'],
    ['EK-05', 'Save the card; a missing name and a wrong email are said beside the field', M, 'electricity/elec-customers.ts'],
    ['EK-06', 'The accounts and the last bills of the customer, each with a way to it', B, 'electricity/elec-customers.ts'],
    ['EK-07', 'Delete a customer, after a question', M, 'electricity/elec-customers.ts'],
    ['EK-08', 'Without the manage permission the card is read only', B, 'electricity/elec-customers.ts'],
  ]),
  ...rows('Settings: prices, calendar, business, retention', [
    ['ES-01', 'The prices and what each was over time; a new price and an update of one', M, 'electricity/elec-settings.ts'],
    ['ES-02', 'A time-of-use price', M, 'electricity/elec-tou-editor.ts'],
    ['ES-03', 'VAT: the rate now, a new rate from a date, the past ones', M, 'electricity/elec-settings.ts'],
    ['ES-04', 'How prices are typed by default: before or with VAT', M, 'electricity/elec-settings.ts'],
    ['ES-05', 'The time-of-use calendar of a year: the kind of a day is changed, added and restored', M, 'electricity/elec-settings-calendar.ts'],
    ['ES-06', 'The business on the bill: details, logo, colour, numbering, terms, with a preview', M, 'electricity/elec-settings.ts'],
    ['ES-07', 'How long the readings are kept, and what that takes', `${S} (drafts: ${M})`, 'screens/electricity/settings-retention.ts'],
  ]),
];

export const WATER: Ability[] = [
  ...rows('Water (the frame)', [
    ['WN-01', 'Water is a tab of Infrastructure; its row holds meters, consumption, alerts, accounts, bills, customers and settings (`infra.water`)', WV, 'shell/nav.ts, screens/infra-water.ts'],
    ['WN-02', 'The bills, the customers and the settings are in the row only for who may use them', WV, 'screens/infra-water.ts'],
    ['WN-03', 'The number of open alerts stands on the tab of the alerts', WV, 'screens/infra-water.ts'],
  ]),
  ...rows('Water: meters', [
    ['WM-01', 'Four figures: today, month to date, meters that report, suspected leaks', WV, 'screens/water/page-meters.ts'],
    ['WM-02', 'The meters with the area, reading, today, month to date and state (a table, cards, or rows on a phone)', WV, 'screens/water/page-meters.ts'],
    ['WM-03', 'Search, and the areas by floor', WV, 'screens/meters-page-base.ts'],
    ['WM-04', 'Add meters: search the sensors, a name and a kind for each', WM, 'screens/water/page-meters.ts'],
    ['WM-05', 'Without the manage permission nothing is offered for adding', WV, 'screens/water/page-meters.ts'],
  ]),
  ...rows('Water: meter card', [
    ['WC-01', 'State, area, reading, last report, kind and the night flow', WV, 'water/meter-card.ts'],
    ['WC-02', 'The consumption chart in three ranges', WV, 'water/meter-card.ts'],
    ['WC-03', 'The open alerts of the meter, each with "handled" and "remind me later"', WA, 'water/meter-card.ts'],
    ['WC-04', 'The lives of the counter and the manual readings; add a reading and undo one', WM, 'water/meter-card.ts'],
    ['WC-05', 'Rename, replace, pause and remove', WM, 'water/meter-card.ts'],
    ['WC-06', 'Without the manage permission the card offers none of them', WV, 'water/meter-card.ts'],
  ]),
  ...rows('Water: consumption', [
    ['WU-01', 'Today, 7 days, 30 days or the previous month: total, against the time before, daily average, night flow', WV, 'screens/water/page-usage.ts'],
    ['WU-02', 'A chart, and the consumption meter by meter', WV, 'screens/water/page-usage.ts'],
    ['WU-03', 'Export to a file', WV, 'screens/water/page-usage.ts'],
  ]),
  ...rows('Water: alerts', [
    ['WL-01', 'The open alerts or all of them, with the figures over them', WV, 'screens/water/page-alerts.ts'],
    ['WL-02', '"Handled" on an alert', WA, 'screens/water/page-alerts.ts'],
    ['WL-03', 'The meter of an alert opens from it', WV, 'screens/water/page-alerts.ts'],
    ['WL-04', 'Export to a file', WV, 'screens/water/page-alerts.ts'],
  ]),
  ...rows('Water: accounts', [
    ['WA-01', 'The accounts, with a search', WV, 'screens/water/page-accounts.ts'],
    ['WA-02', 'An account: its meters, history and bills', WV, 'screens/water/page-accounts.ts'],
    ['WA-03', 'Make a bill', WB, 'screens/water/page-accounts.ts'],
    ['WA-04', 'A new account and an edit: meters added and taken off, and a share of the loss', WM, 'screens/water/page-accounts.ts'],
  ]),
  ...rows('Water: bills', [
    ['WB-01', 'The bills with four figures, narrowed by state and by a search', WB, 'screens/water/page-bills.ts'],
    ['WB-02', 'Export to a file', WB, 'screens/water/page-bills.ts'],
    ['WB-03', 'A bill: its paper, its actions and its log', WB, 'screens/water/page-bills.ts'],
  ]),
  ...rows('Water: customers', [
    ['WK-01', 'The customers, with a search, and a new customer', WB, 'screens/water/page-customers.ts'],
    ['WK-02', 'The card of a customer with the accounts, saved and deleted', WM, 'screens/water/page-customers.ts'],
  ]),
  ...rows('Water: settings', [
    ['WS-01', 'The prices and a new version of one', WM, 'screens/water/page-settings.ts'],
    ['WS-02', 'The rules of the leak alerts, and how long an alert can wait', S, 'screens/water/page-settings.ts'],
    ['WS-03', 'How long the log of the alerts is kept', WM, 'screens/water/page-settings.ts'],
  ]),
];

/** METERS-EASY-CONNECT-2780: "add meters" opens the connection of several meters; choosing one sensor by hand is a click behind its first step. */
const BY_HAND: Ability['moved'] = {
  to: 'Choose by hand, on the first step of connecting meters',
  via: '[data-connect-manual]',
  reason: 'The system finds the meters by itself, so choosing a sensor by hand is the second way and not the first. One click more.',
};
const MOVED: Readonly<Record<string, Ability['moved']>> = { 'EM-11': BY_HAND, 'EM-12': BY_HAND, 'EM-13': BY_HAND };

export const ABILITIES: Ability[] = [...ELECTRICITY, ...WATER].map((a) => (MOVED[a.id] ? { ...a, moved: MOVED[a.id] } : a));
