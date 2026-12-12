from __future__ import annotations

import json
import unittest

from aggregate import AS_OF, SNAPSHOT, TARGET, build, cents, summarise


def item(key="1", **changes):
    values = {
        "ID_položky_rozpočtu": key,
        "ID_Organizácie": "99",
        "Rok": "2021",
        "Druh_rozpočtu": "Kapitálový rozpočet  ",
        "Príjem/Výdavok_-_skratka": "V",
        "Číslo_funkčnej_klasifikácie": "04.5.1.2",
        "Číslo_podskupiny_ek._klasifikácie": "710",
        "Program": " Doprava ",
        "Suma_schválená": "18,10",
        "Suma_upravená": "17.55",
        "Čerpanie_skutočnosť": "16.01",
        "Názov_akcie": "Do not retain this action",
        "Názov_položky_rozpočtu": "Do not retain this label",
    }
    return {**values, **changes}


class AggregationTest(unittest.TestCase):
    def test_integer_cents_and_scope(self):
        rows = [item(), item("2", Čerpanie_skutočnosť="-0.02")]
        result = summarise(rows)
        self.assertEqual(result, [[2021, "V", "K", "04", "710", "transport", 3620, 3510, 1599, 2]])
        self.assertEqual(result, summarise(rows[::-1]))
        self.assertEqual(cents(" 1.2 "), 120)
        self.assertEqual(cents("-2,05"), -205)
        self.assertEqual(cents("0"), 0)

    def test_reject_ambiguous_values(self):
        for value in ["7.502", "NaN", "1e2", "1 000,00", "-12,8.", "90071992547409.92"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                cents(value)

    def test_fail_closed_on_drift(self):
        for records in [
            [],
            [item(), item()],
            [item(), item("2", ID_Organizácie="98")],
            [item(Program="Not reviewed")],
            [item(Číslo_funkčnej_klasifikácie="11")],
            [item(Rok="01")],
            [item(Suma_schválená=None)],
            [item(**{"Číslo_podskupiny_ek._klasifikácie": "1200"})],
        ]:
            with self.assertRaises(ValueError):
                summarise(records)

    def test_labels_and_ids_are_dropped(self):
        raw = json.dumps([item("5432101234")]).encode()
        out = build(raw, "2024-01-15")
        self.assertNotIn(b"Do not retain", out)
        self.assertNotIn(b"5432101234", out)
        self.assertNotIn(b"Organiz", out)

    def test_reused_programme_numbers(self):
        a = item(Program="Verejné osvetlenie", Číslo_programu="5")
        b = item("2", Program="Mestská polícia", Číslo_programu="5")
        c = item("3", Program="Mestská políca", Číslo_programu="19")
        self.assertEqual({row[5]: row[9] for row in summarise([a, b, c])}, {"lighting": 1, "police": 2})


class PublishedSnapshotTest(unittest.TestCase):
    def test_snapshot_identity_and_totals(self):
        data = json.loads(TARGET.read_text("utf-8"))
        self.assertEqual(data["asOf"], AS_OF)
        self.assertEqual(data["sha256"], SNAPSHOT)
        self.assertEqual(data["records"], 84152)
        self.assertEqual(sum(r[9] for r in data["rows"]), data["records"])
        self.assertEqual(len(data["rows"]), 2860)
        self.assertEqual({r[0] for r in data["rows"]}, set(range(2009, 2029)))
        # Aggregated independently from the original records as decimal euros.
        expected = {
            ("V", "B"): 5_179_147_500,
            ("V", "K"): 2_138_048_778,
            ("V", "F"): 399_757_471,
            ("P", "B"): 8_817_048_251,
            ("P", "K"): 409_908_878,
            ("P", "F"): 2_115_867_893,
        }
        for scope, amount in expected.items():
            got = sum(r[8] for r in data["rows"] if r[0] == 2025 and tuple(r[1:3]) == scope)
            self.assertEqual(got, amount)


if __name__ == "__main__":
    unittest.main()
