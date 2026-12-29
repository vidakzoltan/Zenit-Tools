"""Loopback-only FTP/FTPS with a synthetic account, storage and short-lived certificate."""
from pathlib import Path
import logging
import os
import secrets
import subprocess
import tempfile
import threading
from pyftpdlib.authorizers import DummyAuthorizer
from pyftpdlib.handlers import TLS_FTPHandler
from pyftpdlib.servers import FTPServer

HERE = Path(__file__).resolve().parent
logging.basicConfig(level=logging.ERROR)


class Storage(TLS_FTPHandler):
    def on_login(self, username):
        Storage.logins += 1
        self.fs.cwd = '/start'

    def ftp_AUTH(self, arg):
        if arg != 'TLS':
            self.respond('421 Explicit TLS first')
            self.close_when_done()
        else:
            super().ftp_AUTH(arg)

    def ftp_CWD(self, path):
        if self.fs.fs2ftp(path) in ('/', '/start/blocked'):
            self.respond('550 INTERNAL-TEST-ONLY')
        else:
            super().ftp_CWD(path)

    def ftp_MKD(self, path):
        if Path(path).name == 'denied':
            self.respond('550 Write refused')
        else:
            super().ftp_MKD(path)

    def ftp_MLSD(self, path):
        if Path(path).name == 'legacy':
            self.respond('502 Command unsupported')
        else:
            super().ftp_MLSD(path)


with tempfile.TemporaryDirectory() as work:
    base = Path(work)
    root = base / 'storage'
    for name in ('start', 'shared', 'start/shared', 'legacy', 'start/blocked/shared'):
        (root / name).mkdir(parents=True)
        (root / name / 'sample.txt').write_text(name, encoding='ascii')
    cert = base / 'test.crt'
    key = base / 'test.key'
    subprocess.run(['openssl', 'req', '-new', '-x509', '-nodes', '-days', '1',
                    '-newkey', 'rsa:2048', '-keyout', str(key), '-out', str(cert),
                    '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'],
                   stderr=subprocess.DEVNULL, check=True)
    env = dict(os.environ, TEST_FTP_PASSWORD=secrets.token_hex(20))
    for secure in (True, False):
        Storage.logins = 0
        Storage.authorizer = DummyAuthorizer()
        Storage.authorizer.add_user('fixture', env['TEST_FTP_PASSWORD'], str(root), perm='elradfmw')
        Storage.certfile, Storage.keyfile = str(cert), str(key)
        Storage.tls_control_required = Storage.tls_data_required = secure
        with FTPServer(('127.0.0.1', 0), Storage) as server:
            port = server.socket.getsockname()[1]
            thread = threading.Thread(target=server.serve_forever, kwargs={'timeout': .05}, daemon=True)
            thread.start()
            try:
                cmd = [os.getenv('PHP_BINARY', 'php'), '-d', 'curl.cainfo=' + str(cert),
                       str(HERE / 'integration.php'), str(port), str(int(secure))]
                subprocess.run(cmd, check=True, env=env, timeout=40)
                assert Storage.logins < 18, ('connection reuse', Storage.logins)
                if secure:
                    subprocess.run([cmd[0], '-d', 'curl.cainfo=', *cmd[3:], 'untrusted'],
                                   check=True, env=env, timeout=15)
                assert not (root / 'absent').exists()
                assert not (root / 'start' / 'nested' / 'data.bin').exists()
                assert (root / 'start' / ('created-root-' + str(int(secure))) / 'child').is_dir()
                for shared in ('shared', 'start/blocked/shared'):
                    assert not (root / shared / 'denied').exists()
                    created = root / shared / ('direct-' + str(int(secure)))
                    assert (created / 'new child').is_dir()
                    assert not (created / 'new child' / 'data.bin').exists()
                    (created / 'new child').rmdir()
                    created.rmdir()
            finally:
                server.close_all()
                thread.join(2)
