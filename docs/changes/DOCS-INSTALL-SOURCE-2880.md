# DOCS-INSTALL-SOURCE-2880 - the installation pages say what the product does today

Documentation only; no code, setting or text of the product changes.

- The address of the add-on repository is given with its `#addon` branch, with the reason: without it the store clones the whole development repository.
- The recorder fields on the add-on's Configuration page are deprecated: a value there is imported once and then ignored. A new installation leaves them empty and sets the
  recorder inside Arx (Settings › Connections).
- The recorder types that can be chosen are named as the screen shows them: Hikvision, Provision-ISR and "without an NVR"; Frigate is shown as coming soon.

Pages: `smplwise_vms/DOCS.md`, `smplwise_vms/DOCS_HE.md`, `docs/user-guide/he/70-setup-wizard_HE.md`; `GUIDE_ALL_HE.html` is rebuilt with `scripts/build_guide.py`.

The recorder list was read on the screen of a 2.86.0 demo. A real Provision-ISR recorder was not connected for this change.
