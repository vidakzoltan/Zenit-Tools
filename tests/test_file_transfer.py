"""Run the isolated PHP contract as part of the repository baseline."""
import os
from pathlib import Path
import shutil
import subprocess
import unittest


class FileTransfer(unittest.TestCase):
    @unittest.skipUnless(shutil.which(os.getenv('PHP_BINARY', 'php')), "PHP CLI unavailable")
    def test_contract(self):
        test = Path(__file__).resolve().parents[1] / 'packages/file-transfer/tests/contract.php'
        subprocess.run([os.getenv('PHP_BINARY', 'php'), str(test)], check=True, timeout=15)
