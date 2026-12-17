"""Deterministic fixture benchmark for the offline investigation example."""
import itertools
import unittest

from examples.station import investigate


class StationBenchmark(unittest.TestCase):
    def test_state_and_permissions(self):
        cases = [
            ({}, "unknown", ["§2.1", "§2.2"]),
            ({"part_present": True, "cycle_ready": True}, "ready", []),
            ({"part_present": False, "cycle_ready": True}, "blocked", ["§2.1"]),
            ({"part_present": True, "cycle_ready": False}, "blocked", ["§2.2"]),
            ({"part_present": "yes", "cycle_ready": True}, "unknown", ["§2.1"]),
            ({"part_present": False}, "blocked", ["§2.1", "§2.2"]),
        ]
        tools = {"read_signal": "allow", "read_manual": "allow",
                 "write_signal": "deny", "unknown": "deny",
                 "UnExPeCtEd": "deny"}
        for case, tool in itertools.product(cases, tools):
            signals, expected, sources = case
            with self.subTest(signals=signals, tool=tool):
                result = investigate(signals, tool)
                self.assertEqual(result["state"], expected)
                self.assertEqual([e["source"] for e in result["evidence"]], sources)
                self.assertEqual(result["decision"], tools[tool])
