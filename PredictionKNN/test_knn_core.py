"""Tests de non-regression du moteur KNN a cinq caracteristiques."""

import unittest
from pathlib import Path

from knn_core import (
    KNNValidationError,
    build_sklearn_model,
    dataset_profile,
    distance,
    load_csv_file,
    predict_manual,
    predict_sklearn,
    prepare_data,
    rank_observations,
    standardize_data,
    validate_k,
)


class FiveFeatureKNNTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(__file__).with_name("examples") / "sante_5_features.csv"
        columns, rows = load_csv_file(path)
        cls.data = prepare_data(rows, columns, "Class", columns[:5], required_feature_count=5)
        cls.values = [30, 70, 173, 119, 93]

    def test_manual_and_sklearn_agree_in_five_dimensions(self):
        manual, neighbors, votes = predict_manual(self.data, self.values, 3)
        sklearn = predict_sklearn(self.data, self.values, 3, build_sklearn_model(self.data, 3))
        self.assertEqual(manual, "Healthy")
        self.assertEqual(manual, sklearn)
        self.assertEqual(len(neighbors), 3)
        self.assertEqual(sum(votes.values()), 3)

    def test_distances_include_every_selected_feature(self):
        ranked = rank_observations(self.data, self.values)
        self.assertEqual(len(ranked), len(self.data.X))
        self.assertTrue(all(len(item["differences"]) == 5 for item in ranked))
        self.assertEqual(ranked, sorted(ranked, key=lambda item: (item["distance"], item["index"])))

    def test_standardized_manual_and_sklearn_agree(self):
        data, values, _ = standardize_data(self.data, self.values)
        manual, _, _ = predict_manual(data, values, 3)
        sklearn = predict_sklearn(data, values, 3)
        self.assertEqual(manual, sklearn)

    def test_five_feature_contract_rejects_wrong_count(self):
        with self.assertRaises(KNNValidationError):
            prepare_data(
                [{"a": "1", "b": "2", "target": "yes"}, {"a": "3", "b": "4", "target": "no"}],
                ["a", "b", "target"], "target", ["a", "b"], required_feature_count=5,
            )

    def test_manhattan_manual_and_sklearn_agree(self):
        manual, _, _ = predict_manual(self.data, self.values, 3, "manhattan")
        sklearn = predict_sklearn(self.data, self.values, 3, metric="manhattan")
        self.assertEqual(manual, sklearn)
        self.assertEqual(distance([1, 2, 3, 4, 5], [2, 4, 3, 3, 8], "manhattan"), 7)

    def test_profile_is_non_destructive_and_reports_columns(self):
        rows = [{"x": "1", "kind": "A"}, {"x": "3", "kind": "B"}]
        profile = dataset_profile(["x", "kind"], rows)
        self.assertEqual(profile["numeric_columns"], ["x"])
        self.assertEqual(profile["categorical_columns"], ["kind"])
        self.assertEqual(profile["missing"], {"x": 0, "kind": 0})
        self.assertEqual(rows[0]["x"], "1")

    def test_invalid_k_is_rejected(self):
        with self.assertRaises(KNNValidationError):
            validate_k(13, len(self.data.X))


if __name__ == "__main__":
    unittest.main()
