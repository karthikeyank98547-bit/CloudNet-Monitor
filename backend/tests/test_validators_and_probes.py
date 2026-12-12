import importlib.util
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
VALIDATORS_PATH = BACKEND_DIR / "app" / "validators.py"

spec = importlib.util.spec_from_file_location("validators", VALIDATORS_PATH)
assert spec and spec.loader
validators = importlib.util.module_from_spec(spec)
spec.loader.exec_module(validators)


class ValidatorAndProbeSafetyTests(unittest.TestCase):
    def test_valid_ipv4_and_fqdn_accepted(self):
        self.assertTrue(validators.is_valid_ip_or_host("10.20.4.9"))
        self.assertTrue(validators.is_valid_ip_or_host("core-rtr-01.cloudnet.internal"))

    def test_shell_injection_characters_rejected(self):
        self.assertFalse(validators.is_valid_ip_or_host("10.0.0.1; rm -rf /"))
        self.assertFalse(validators.is_valid_ip_or_host("host && whoami"))
        self.assertFalse(validators.is_safe_probe_target("169.254.169.254"))
        self.assertFalse(validators.is_safe_probe_target("127.0.0.1"))
        self.assertFalse(validators.is_safe_probe_target("localhost"))

    def test_private_probe_policy_toggle(self):
        self.assertTrue(validators.is_safe_probe_target("10.20.0.1", allow_private=True))
        self.assertFalse(validators.is_safe_probe_target("10.20.0.1", allow_private=False))

    def test_device_payload_validation(self):
        bad = validators.validate_device_payload(
            {
                "name": "a",
                "ipAddress": "bad ip;",
                "macAddress": "bad-mac",
                "category": "InvalidType",
                "status": "Unknown",
                "location": "",
                "vendor": "",
                "snmpEnabled": False,
                "icmpEnabled": False,
            }
        )
        self.assertIn("name", bad)
        self.assertIn("ipAddress", bad)
        self.assertIn("macAddress", bad)
        self.assertIn("category", bad)
        self.assertIn("status", bad)
        self.assertIn("location", bad)
        self.assertIn("vendor", bad)
        self.assertIn("protocol", bad)

        good = validators.validate_device_payload(
            {
                "name": "core-edge-09",
                "ipAddress": "10.20.4.9",
                "macAddress": "AA:BB:CC:DD:EE:FF",
                "category": "Router",
                "status": "Online",
                "location": "DC-East Rack A09",
                "vendor": "Cisco Catalyst 9300",
                "snmpEnabled": True,
                "icmpEnabled": True,
            }
        )
        self.assertEqual(good, {})

    def test_email_validation(self):
        self.assertTrue(validators.validate_email("m.vance@cloudnet-noc.io"))
        self.assertFalse(validators.validate_email("not-an-email"))


if __name__ == "__main__":
    unittest.main()
