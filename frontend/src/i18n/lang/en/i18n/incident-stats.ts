// CR-I18N-LAZY-LANG-2443: language pack table of src/i18n/incident-stats.ts, fetched only when the page is in this language (i18n/lang-packs.ts).
/* eslint-disable */

export const en = { loading: 'Reading the incidents…', errorTitle: 'The statistics could not be loaded', errorHint: 'The incidents themselves work as usual. Try again in a moment.',
  retry: 'Try again', forbiddenTitle: 'You have no permission for these statistics', period: 'Period', p7: '7 days', p30: '30 days', p90: '90 days', pCustom: 'Range',
  fromDay: 'From date', toDay: 'To date', place: 'Place', allPlaces: 'All places', errOrder: 'The start date is after the end date.', errFuture: 'The end date has not come yet.',
  errLong: 'Up to {days} days can be shown.', errDate: 'Choose both dates.', look: 'Worth checking:', lookFalse: '{n} false alarms of {of}', lookFault: '{n} faults of {of}', lookBoth: '{n} false alarms or faults of {of}',
  lookMore: 'and {n} more', fine: 'No detector needs a special check in this period.', notEnough: 'There are not enough classified incidents yet to say which detector to check (at least {min} needed).',
  nothing: 'No incidents were recorded in this period, so there is nothing to measure.', kIncidents: 'Incidents', kFalse: 'False alarms', kSeen: 'Typical time to a response',
  kClose: 'Typical time to closing', kUnclassified: 'Closed without a class', dOpen: '{n} open', dShare: '{share}% of the classified', dMeasured: 'measured on {n}', dUnseen: '{n} without a response',
  none: 'No data', tabs: 'Breakdown', tDetectors: 'Detector', tAreas: 'Place', tTime: 'Time', tPeople: 'Operator', cDetector: 'Detector', cPlace: 'Place', cPeriod: 'Period',
  cPerson: 'Operator', cState: 'State', cIncidents: 'Incidents', cReal: 'Real', cFalse: 'False', cFault: 'Fault', cTest: 'Test', cShare: 'False %', cLast: 'Last', cSeen: 'To response',
  cClose: 'To closing', cFirst: 'Responded first', cAssigned: 'Assigned', cClosed: 'Closed', lookChip: 'Check it', kindPanel: 'The alarm panel (detector not recorded)',
  removed: '(removed)', inactive: '(inactive)', unknownPerson: 'Unknown user', noPlace: 'No location on the map', notMeasured: 'Not measured', partly: '(partly)',
  empty: 'No incidents in this period', emptyDetectors: 'No incidents opened by a detector in this period', since: 'Data since {day}', sinceNever: 'No incidents recorded yet',
  classes: 'Classes since {day}', classesNever: 'No incident was classified yet', wasOff: 'The module was off for part of the period',
  autoOff: 'An alarm does not open an incident by itself, so only incidents that people opened are counted', wasOffShort: 'The module was off at times',
  autoOffShort: 'Only incidents people opened', rule: 'Check it = at least {min} false alarms or faults, and at least {share}% of the classified',
  noDetector: '{n} incidents were opened without a detector', peopleNote: 'Names are shown only to those who manage people. Viewing is recorded in the log.',
  timeNote: 'A day that was not measured is not a zero',
};
