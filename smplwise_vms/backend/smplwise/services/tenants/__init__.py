"""Tenant Relations ("קשרי דיירים"; "פרסום" on a commercial site) - docs/changes/CR-TENANTS-2690.md.

TENANTS-CORE-2690 owns the foundation of this package:

* `model`        the closed vocabularies, the field rules and the phone number normaliser (no database);
* `settings_doc` the revision-checked settings document `tenants.settings`, the separate switches and the per-building overrides;
* `access`       the module switch, the building scope and the committee visibility rules (a `Viewer` per request);
* `activity`     the single writer of the resident activity log (`record`) - every later row calls it;
* `store`        units and resident cards (create, read, edit, move, remove) with their constraints;
* `registry`     the interfaces later rows plug into: gate routers (GATE mounts them), resident-file parts (FILE reads them), card
                 hooks (GATE ends pairings when a number changes or a card leaves) and the paired-device counter of a card;
* `backup_lists` the tables and settings the project backup carries or never carries for this module;
* `text`         the module's refusal texts in Hebrew and English.

A resident is a card, never a user or an identity (docs/security/TENANTS_RESIDENT_GATE.md): nothing in this package reads or writes the
platform's users, identity links or role bindings (a repository test pins the imports)."""
