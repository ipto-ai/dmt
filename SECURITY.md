# Security and privacy

Report sensitive issues privately through the repository host's private vulnerability reporting feature if enabled, or contact a maintainer privately. Do not include real files, identifiers, model weights, active session URLs or personal data in public issues.

Use only trusted GGUF models and trusted sending devices. Treat all submitted files as untrusted, even if the filename looks familiar. The desktop does not scan for malware or strip metadata. Review consent, location data, private messages and third-party rights before sharing anything.

The desktop binds a temporary HTTP listener only when a user starts a session. Private IPv4 and shared-address ranges alone do not authenticate peers. Anyone who can reach the listener and has the QR link can submit data and view the selected offer. Use the Tailscale IP and restrictive tailnet access rules for confidential transfers. LAN HTTP is plaintext. Never forward the port or expose the listener to the internet.

Desktop profiles and offers live in the local application data folder under `library/workspace.json`. Older alpha.2 builds and browser previews use webview storage. The workspace, temporary files, backups and recovery copies can include filenames, fingerprints, seller contacts and terms in plaintext. Use device encryption, protect backups, and avoid synced folders when saving sensitive uploads. Restore only trusted backups: format checks cannot establish source authenticity or training rights.

Deleting a profile leaves saved files, existing offers and exported copies intact. Clearing records does not securely erase disk remnants or remove old backups. A matching fingerprint establishes byte equality with the supplied offer; it does not authenticate the sender.
