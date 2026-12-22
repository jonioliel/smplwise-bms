/**
 * MOCKUP-2820 (MOCKUP, for the owner's approval; never merged as it is): a page loaded at `#/mockup/<address>` shows the product's own
 * screen of `<address>` with what version 2.82 would add to it (on-call and escalation, fault stickers, documents for residents). The same
 * address without the prefix is today's screen: that is how every "today / after" pair is made. Fixed for the life of the page load.
 */
const PREFIX = /^#\/mockup(?=\/)/;
export const MOCKUP_2820 = typeof window !== 'undefined' && PREFIX.test(window.location.hash);
/** The address of the screen behind the mockup's address. */
export const withoutMockup = (hash: string): string => hash.replace(PREFIX, '#');
