WISKEY-PKG-2590: bundled WisKey packages (wiskey-ha-<version>.zip, contract docs/wiskey/PACKAGE_CONTRACT_v1.md).

This folder is EMPTY in the public repository: everything in it except this README is git-ignored. Before an add-on build, the
release step may place accepted, signed WisKey packages here; the image copies the folder to /app/vendor/wiskey and Arx offers
them in Settings > Security > WisKey versions after verifying each one again (signature with the pinned key, files, channel).
Never commit a package, WisKey source code or any key.
