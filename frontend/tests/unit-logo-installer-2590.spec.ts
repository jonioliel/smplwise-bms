import { test, expect } from '@playwright/test';
import { EMPTY_INSTALLER, INSTALLER_PLACEMENTS, INSTALLER_SCREENS, brandFromView, installerFromView, installerHasLogo, installerSlot, type InstallerState } from '../src/design/brand-logo';

// LOGO-INSTALLER-2590 (owner 2026-12-08): the installer logo has its own placement (beside the developer logo | beside the SmplWise logo)
// and its own screens (all | the sign-in page and the home screen only). The pure rules the shell placements share.
//   npx playwright test -c playwright.unit.config.ts tests/unit-logo-installer-2590.spec.ts

const F = 'aaaaaaaaaaaaaaaa.png';
const on = (over: Partial<InstallerState> = {}): InstallerState => ({ ...installerFromView({ enabled: true, name: 'מתקין', logo_file: { light: F, dark: null } }), ...over });

test('the choices and their defaults: the behaviour before 2.59', () => {
  expect(INSTALLER_PLACEMENTS).toEqual(['with_company', 'with_product']);
  expect(INSTALLER_SCREENS).toEqual(['all', 'signin_home']);
  expect(EMPTY_INSTALLER.placement).toBe('with_company');
  expect(EMPTY_INSTALLER.screens).toBe('all');
  // a server before 2.59 sends neither key
  const old = installerFromView({ enabled: true, name: 'מתקין' });
  expect([old.placement, old.screens]).toEqual(['with_company', 'all']);
});

test('the server block is read; an unknown value reads as the default', () => {
  const w = installerFromView({ enabled: true, placement: 'with_product', screens: 'signin_home' });
  expect([w.placement, w.screens]).toEqual(['with_product', 'signin_home']);
  const bad = installerFromView({ enabled: true, placement: 'left', screens: 'home' });
  expect([bad.placement, bad.screens]).toEqual(['with_company', 'all']);
  const wrongType = installerFromView({ enabled: true, placement: 1 as never, screens: null as never });
  expect([wrongType.placement, wrongType.screens]).toEqual(['with_company', 'all']);
  // switched off: nothing of the block is read, whatever it carries
  expect(installerFromView({ enabled: false, placement: 'with_product', screens: 'signin_home' })).toEqual(EMPTY_INSTALLER);
});

test('brandFromView carries both through /me.brand and the cache', () => {
  const s = brandFromView({ installer: { enabled: true, placement: 'with_product', screens: 'signin_home', logo_file: { light: F, dark: null } } });
  expect([s.wl.placement, s.wl.screens]).toEqual(['with_product', 'signin_home']);
  expect(brandFromView({ size: 'l' }, s).wl).toEqual(s.wl);
});

test('installerSlot: off = nowhere, on any screen', () => {
  for (const placement of INSTALLER_PLACEMENTS)
    for (const screens of INSTALLER_SCREENS)
      for (const home of [true, false]) expect(installerSlot({ ...on({ placement, screens }), enabled: false }, home)).toBeNull();
});

test('installerSlot: placement picks the neighbour; the default is beside the developer logo everywhere (as before 2.59)', () => {
  expect(installerSlot(on(), true)).toBe('company');
  expect(installerSlot(on(), false)).toBe('company');
  expect(installerSlot(on({ placement: 'with_product' }), true)).toBe('product');
  expect(installerSlot(on({ placement: 'with_product' }), false)).toBe('product');
});

test('installerSlot: sign-in and home only = no installer logo on an inner screen, either placement', () => {
  expect(installerSlot(on({ screens: 'signin_home' }), true)).toBe('company');
  expect(installerSlot(on({ screens: 'signin_home' }), false)).toBeNull();
  expect(installerSlot(on({ placement: 'with_product', screens: 'signin_home' }), true)).toBe('product');
  expect(installerSlot(on({ placement: 'with_product', screens: 'signin_home' }), false)).toBeNull();
});

test('the owner\'s NMC choice (beside the developer logo, sign-in and home only) is expressible', () => {
  const nmc = on({ placement: 'with_company', screens: 'signin_home' });
  expect(installerSlot(nmc, true)).toBe('company');
  expect(installerSlot(nmc, false)).toBeNull();
});

test('installerHasLogo: only an enabled profile with a stored file', () => {
  expect(installerHasLogo(on())).toBe(true);
  expect(installerHasLogo(on({ files: { light: null, dark: F } }))).toBe(true);
  expect(installerHasLogo(on({ files: { light: null, dark: null } }))).toBe(false);
  expect(installerHasLogo({ ...on(), enabled: false })).toBe(false);
});
