import pathlib
import unittest


class DeploymentDescriptorTests(unittest.TestCase):
    def test_exact_managed_task_and_target(self):
        expected = "---\ndeployment:\n  tasks:\n    - export DEPLOYPATH=\"$HOME/public_html/webapps/zenit_tools\"\n    - zenit-tools-release\n"
        root = pathlib.Path(__file__).resolve().parents[1]
        self.assertEqual((root / '.cpanel.yml').read_bytes(), expected.encode('utf-8'))


if __name__ == '__main__':
    unittest.main()
