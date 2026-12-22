import { expect, test } from '@playwright/test';
import { permissionNames } from '../src/screens/system-access-logic';
import { permissionLabels } from './helpers/permission-labels';

// ACCESS-NAMES-AUTOMATIONS-2780: a permission is shown by its name. The server names every permission it knows; a role kept from an older
// version (a restored backup, a removed module) may still hold one it does not - the reader gets a count, never the code. No browser.

const he = permissionLabels('he');
const name = (p: string): string | undefined => he[p];

test('permissions are listed by their names, in the order they came', () => {
  expect(permissionNames(['video.live', 'map.read'], name)).toEqual(['שידור חי', 'צפייה במפה']);
  expect(permissionNames([], name)).toEqual([]);
});

test('permissions without a name are counted at the end, never spelled', () => {
  expect(permissionNames(['zz.old', 'video.live'], name)).toEqual(['שידור חי', 'הרשאה נוספת ללא שם']);
  expect(permissionNames(['zz.old', 'video.live', 'zz.older'], name)).toEqual(['שידור חי', '2 הרשאות נוספות ללא שם']);
  expect(permissionNames(['zz.old'], () => '')).toEqual(['הרשאה נוספת ללא שם']);
});
