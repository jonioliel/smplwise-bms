# ROLE-NAME-2820 - one name for the system administrator (version 2.82)

| | |
|---|---|
| Branch | `pilot/ROLE-NAME-2820`, cut from `release/2800-all` |
| Status | the owner decided on 25.12.2026: "מנהל מערכת", as in the product |
| Identifiers | none changed (`system_admin`, the setting `bootstrap_admin_username`, permission ids) |

The name was already right in the role list, the messages and nearly every text. These places called the same role something else:

| Where | Was | Is |
|---|---|---|
| Access: why a person holds the role (`api/access.ts`) | מנהל ראשון (bootstrap) | מנהל המערכת הראשון (bootstrap) |
| Setup wizard, the add-on's options (`system-setup.ts`) | שם משתמש של המנהל הראשון | שם משתמש של מנהל המערכת הראשון |
| Building mapping, two switches (`system-mapping.ts`) | רק מנהל הרשאות יכול לשנות. | רק מנהל מערכת יכול לשנות. |
| The check before several buildings are turned on (`mb-enable-check.ts`) | מנהל הרשאות יכול גם להגדיר לדלג | מנהל מערכת יכול גם להגדיר לדלג |
| The add-on's options (`translations/he.yaml`, `en.yaml`) | מנהל ראשון; מנהל Arx | מנהל המערכת הראשון; מנהל מערכת |
| `DOCS_HE.md`, `DOCS.md` | מנהל VMS, מנהל ה-VMS, מנהל ראשון | מנהל מערכת |
| Guides 10, 72 and 81, and the one-page guide | מנהל ה-VMS, מנהל Arx, מנהל VMS | מנהל מערכת |

English says "system administrator" in the same places (it was "permissions administrator", "first admin", "Arx administrator" and "VMS
administrator"). The residents' app, the only part in Arabic and Russian, does not name this role.

"מנהל הרשאות" was checked against the server: only `system_admin` holds `rbac.roles.manage`.

## Somebody else, and left as they are

* "מנהל הבית" in the home interface: it needs `rbac.assign` or a permission of the feature, which a site administrator or a custom role may hold too.
* An administrator of the home system or of its infrastructure (Home Assistant), and the owner of the system ("בעל המערכת").
* Site, team, alert, department, calendar and facility managers.
* `MASTER_SPEC_HE.md`, `docs/security/`, older change notes, release notes and mockups: records of their day.

`tests/test_role_name_2820.py` reads the sources and fails when one of the old names comes back.
