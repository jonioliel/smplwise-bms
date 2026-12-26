import { test, expect } from '@playwright/test';
import { missingBytes, missingPartsText, sizeText } from '../src/api/backup';

// BACKUP-SIZE-2820: the sizes and the missing space in the words of the backup page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-backup-size-2820.spec.ts

test('sizes are told in the unit a person reads, and what is missing is rounded up', () => {
  const plain = (n: number) => sizeText(n).replace(/[\u2066\u2069]/g, '').replace('\u00a0', ' ');
  expect([plain(500), plain(300 * 1024), plain(200 * 1024 ** 2), plain(1.5 * 1024 ** 3), plain(64 * 1024 ** 3)]).toEqual(['1 KB', '300 KB', '200 MB', '1.5 GB', '64 GB']);
  expect(missingBytes({ needed_bytes: 10 * 1024 ** 2 + 1, free_bytes: 0 })).toBe(11 * 1024 ** 2);
  expect(missingBytes({ needed_bytes: null, free_bytes: 3 })).toBeNull();
  expect(missingBytes({ needed_bytes: 1, free_bytes: 3 })).toBeNull();
});

test('the measurements that are missing in a backup, all or some; nothing for a whole one and for a server that does not say', () => {
  expect([['energy'], ['water'], ['energy', 'water'], [], undefined].map((missing_parts) => missingPartsText({ missing_parts })))
    .toEqual(['חסרות מדידות חשמל', 'חסרות מדידות מים', 'חסרות מדידות חשמל ומים', '', '']);
});
