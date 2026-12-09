// CR-I18N-LAZY-LANG-2443: language pack table of src/i18n/station-caps.ts, fetched only when the page is in this language (i18n/lang-packs.ts).
// Moved by scripts/i18n-split-langs.mjs; edit the texts here.
/* eslint-disable */

export const en = {
  reasons: {
    not_reported: 'The installed intercom system does not report the station’s capabilities',
    not_read: 'The station’s capabilities have not been read yet',
    station_not_reported: 'No capabilities were reported for this station',
    provider_unknown: 'This version does not know the station’s manufacturer',
    schema_unknown: 'The station’s report is in a newer format this version does not read',
    unsupported: 'The station does not support this action',
    unknown: 'It has not been verified that the station supports this action',
    relay_count_unknown: 'The station’s number of relays is unknown',
    relay_missing: 'The station has no such relay',
  },
  actions: {
    door: 'Door release',
    relay2: 'Relay 2',
    talk: 'Talk',
    video: 'Live video',
    snapshot: 'Station picture',
    listen: 'Listen',
    users: 'Users on the station',
    cards: 'Cards',
    pin: 'PIN code',
    qr: 'QR code',
    schedules: 'Schedules',
    events: 'Events',
  },
  unread: {
    fallback: 'The station’s capabilities could not be read. Actions are shown as before.',
    strict: 'The station’s capabilities could not be read. Actions that depend on them are hidden until a read succeeds.',
  },
  setting: {
    label: 'When a station’s capabilities cannot be read, show only what was actually read',
    text: 'Off (default): when the read fails and nothing was verified before, the door, talk and video buttons stay as before, with a note that the capabilities could not be read. On: actions that depend on the capabilities are hidden until a read succeeds. Capabilities already verified always decide. The switch is saved at once, without the save button. Only a system administrator changes this, and every change is logged.',
    saved: 'Saved',
    failed: 'The change was not saved',
  },
  blocked: '{action} is not available at this station: {reason}',
  row: {
    title: 'Station capabilities',
    provider: 'Manufacturer',
    checked: 'Checked',
    stale: 'From the last successful check',
    notReported: 'Not reported',
    notRead: 'Not read yet',
    supported: 'Supported',
    unsupported: 'Not supported',
    unknown: 'Unknown',
    providerUnknown: 'Unknown manufacturer',
    relays: 'Relays',
  },
  providers: {
    hikvision: 'Hikvision',
    akuvox: 'Akuvox',
  },
};
