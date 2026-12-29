# File transfer / Fájlátvitel

**Status: candidate** · [STD-015](../../docs/standards/STANDARD-CATALOG.md) · [#28](https://github.com/vidakzoltan/Zenit-Tools/issues/28)

The two files in `src/` form a standalone PHP 8.2+ source candidate. Require `src/FtpStorage.php` with its sibling `TransferFailure.php`. Use a PHP cURL build with FTP and TLS support and a trusted CA store. No account service, database, framework, installer or release is required. Pin both files to one reviewed commit and verify their hashes. Keep the included Boost license.

## Storage contract

- The constructor takes host, port, user, password, root, TLS, passive mode, timeout in seconds, public-address policy and write permission. It resolves the host but makes no FTP request. Defaults are explicit FTPS with verified peer and name, encrypted data and control channels, passive connections, a 20-second timeout, public IPv4 only and read-only access. No retry in plaintext. Plain FTP must be selected explicitly and sends data and credentials in clear text.
- The host application owns authentication, its credentials and configuration, and authorizes every operation. Never take the write or network policy from form input. Non-public targets require an isolated test or an explicit trusted network policy. The client pins the selected address, ignores passive server address hints and does not use proxies or follow redirects. FTP-side account isolation remains necessary, including for server-side symbolic links.
- A leading slash selects the FTP root. `./` selects the login directory. Bare configured roots default to absolute paths. Applications with a historically relative default may normalize with `FtpStorage::directory($path, false)`. Operations accept only relative names under the configured root. The client never searches other roots after an error.
- `probe` checks directory access, `names` lists direct names and `entries` returns name, type, size and mtime. The latter uses MLSD with a Unix LIST fallback for unsupported commands. A listing is not proof of write permission. `read` requires a byte ceiling. `readRange` requires the exact requested length. Results are held in memory.
- Only a write-enabled adapter may call `ensureDirectory`, `upload` or `delete`. The caller selects the file name, enforces size, ownership and overwrite policy, and handles partial uploads or compensation. Read operations never create folders. If a configured root is accessible, each missing child is created from its nearest accessible parent using a direct CWD; access to ancestors outside the root is unnecessary. A successful direct CWD confirms creation, including concurrent creation. Use app-specific validation before serving downloaded files.
- `TransferFailure` provides operation, reason, cURL code, last FTP status and a safe Hungarian message. Use reason codes for localized UI. A zero status means there is no server reply. The last response may precede the failing operation. Do not log raw requests or connection profiles.

## Használat

A két forrásfájl együtt használható PHP 8.2-től, FTP-t és TLS-t támogató cURL kiterjesztéssel. A forrásjelölt önálló, a kiadás külön ellenőrzéshez kötött. Az alkalmazás kezeli a hitelesítő adatokat, a jogosultságokat, a fájlméretet, az állománytípusokat és a mentés utáni ellenőrzést.

A `/mappa` az FTP-gyökérből, a `./mappa` a belépési könyvtárból indul. A két név más-más fájlra mutathat. A kliens az előírt mappát egyben kéri, és hiba után nem választ másik célt. A kapcsolatpróba, a listázás, az olvasás és a törlés nem hoz létre könyvtárat. Írás csak külön engedéllyel lehetséges. Az FTPS mód ellenőrzi a tanúsítványt és a kiszolgáló nevét, a sima FTP csak kifejezett választással használható.

## Verification / Ellenőrzés

Run the contract without a network. The optional loopback integration also requires Python 3, pyftpdlib with TLS support and the OpenSSL command-line tool. It uses temporary credentials, a temporary certificate and synthetic files. It checks both directory origins, denied root access, certificate rejection, active and passive transfers, missing directories, limits, metadata, range reads and deletion.

```sh
php packages/file-transfer/tests/contract.php
python3 packages/file-transfer/tests/integration.py
```
