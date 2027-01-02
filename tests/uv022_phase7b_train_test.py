"""python3 tests/uv022_phase7b_train_test.py  (made-up data only)"""
import importlib.util, json, os, tempfile, unittest
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("train", os.path.join(HERE, "..", "scripts", "uv022-phase7b-train.py"))
T = importlib.util.module_from_spec(spec)
spec.loader.exec_module(T)


def dataset(per_day=120, signal=2.0, seed=1, unlabelled=0.1):
    """Rows as the export writes them, and the test labels it keeps sealed."""
    rng, rows, sealed = np.random.default_rng(seed), [], []
    for day in range(1, 32):
        split = "train" if day <= 20 else "validation" if day <= 25 else "test"
        for i in range(per_day):
            late, wind = float(rng.uniform(0, 100)), float(rng.normal())
            p = 1 / (1 + np.exp(-(-1.5 + signal * (late - 50) / 25)))
            label, row_id = int(rng.random() < p), f"{day:02d}-{i:04d}"
            known = rng.random() >= unlabelled
            rows.append({"releaseRowId": row_id, "horizon": "T-6h", "split": split, "studyDay": day,
                         "features": {"wind_bin": None if rng.random() < 0.3 else str(int(abs(wind) * 2))},
                         "extended": {"previous_hour_late_share_pct": None if rng.random() < 0.1 else late, "wx_wind_speed_kt": wind,
                                      "origin_size_class": int(rng.integers(0, 3)), "departure_hour_local": int(rng.integers(0, 24)),
                                      "origin_world_region": ["EU", "AS"][i % 2], "reading_minutes_before_cutoff": int(rng.integers(0, 40))},
                         "label": None if split == "test" or not known else label, "labelSealed": split == "test", "labelWeight": 1.1 if known and split != "test" else None})
            if split == "test":
                sealed.append({"releaseRowId": row_id, "label": label})
    return rows, sealed


def lines(path, rows):
    with open(path, "w") as f:
        f.writelines(json.dumps(r) + "\n" for r in rows)


class Train(unittest.TestCase):
    def test_a_real_signal_is_found_end_to_end_and_the_test_opens_once(self):
        rows, sealed = dataset()
        with tempfile.TemporaryDirectory() as d:
            data, labels, out, final = (os.path.join(d, n) for n in ("d.jsonl", "l.jsonl", "r.json", "t.json"))
            lines(data, rows), lines(labels, sealed)
            T.main(["develop", data, out])
            report = json.load(open(out))
            self.assertEqual((report["status"], report["test_rows_read"]), ("DEVELOPMENT_COMPLETE", 0))
            self.assertGreater(report["validation"][report["chosen"]["model"]]["brier_skill_interval"][0], 0.1)
            # Taking away the source that carries the signal removes the skill.
            self.assertLess(report["without_source"]["AERODATABOX_BOARD"], 0.05)
            self.assertEqual(len(report["learning_curve"]), 4)
            release = json.load(open(out + ".release.json"))
            self.assertEqual((release["model_id"], release["dataset_sha256"], release["development_report_sha256"]),
                             (report["model_id"], T.sha256(data), T.sha256(out)))
            self.assertEqual(release["release_id"], T.identity(release))
            self.assertIsNone(release["dataset_release"])
            chosen = json.load(open(out + ".frozen.json"))
            json.dump({**chosen, "model_id": "0" * 64}, open(out + ".other.json", "w"))
            with self.assertRaisesRegex(SystemExit, "EVALUATED_MODEL_DIFFERS"):
                T.main(["test", data, labels, out + ".other.json", final])
            self.assertFalse(os.path.exists(final))
            T.main(["test", data, labels, out + ".frozen.json", final])
            self.assertEqual(json.load(open(final))["model_id"], report["model_id"])
            self.assertTrue(json.load(open(final))["gates"]["better_than_base_rate"])
            with self.assertRaisesRegex(SystemExit, "TEST_ALREADY_OPENED"):
                T.main(["test", data, labels, out + ".frozen.json", final])
            with self.assertRaisesRegex(SystemExit, "OUTPUT_EXISTS"):
                T.main(["develop", data, out])
            lines(data, rows[:-1])
            with self.assertRaisesRegex(SystemExit, "DATASET_CHANGED"):
                T.main(["test", data, labels, out + ".frozen.json", final + "2"])

    def test_every_model_kind_saves_loads_and_predicts_the_same(self):
        rows, _ = dataset(per_day=40)
        train = [r for r in rows if r["split"] == "train" and r["label"] is not None]
        names, y = T.input_names(train), np.array([r["label"] for r in train], float)
        for name in T.MODELS:
            frozen = {"model": name, "missing_label_weights": False, "inputs": names, "dataset_sha256": "x"}
            saved = json.loads(json.dumps(T.artifact_for(rows, frozen, "EXPLORATORY_ONLY"), allow_nan=False))
            fitted = T.make(name, names).fit(train, y, np.ones(len(y)))
            np.testing.assert_allclose(T.predict_saved(saved, rows[:200]), fitted.predict(rows[:200]), atol=1e-6, err_msg=name)
            self.assertEqual(saved["model_id"], T.identity(saved))

    def test_the_saved_model_scores_new_records_and_declines_thin_or_wrong_ones(self):
        rows, _ = dataset(per_day=40)
        with tempfile.TemporaryDirectory() as d:
            data, out, new, scores = (os.path.join(d, n) for n in ("d.jsonl", "r.json", "n.jsonl", "s.jsonl"))
            lines(data, rows)
            T.main(["develop", data, out])
            model = out + ".model.json"
            # Enough inputs to pass the count, but nothing from the source every
            # training record had.
            held = json.load(open(model))["required_families"]
            self.assertTrue(held)
            gone = {n for members in held.values() for n in members}
            bare = {**rows[2], "releaseRowId": "bare",
                    "features": {k: v for k, v in (rows[2].get("features") or {}).items() if k not in gone},
                    "extended": {k: v for k, v in (rows[2].get("extended") or {}).items() if k not in gone}}
            thin = {"releaseRowId": "thin", "horizon": "T-6h", "features": {}, "extended": {}}
            lines(new, [{**rows[0], "label": None}, thin, {**rows[1], "releaseRowId": "late", "horizon": "T-90m"}, bare])
            T.main(["score", model, new, scores])
            got = [json.loads(x) for x in open(scores)]
            self.assertEqual([x["not_scored"] for x in got], [None, "TOO_FEW_INPUTS", "OTHER_HORIZON", "TOO_FEW_INPUTS"])
            self.assertEqual({x["use"] for x in got}, {"RESEARCH_ONLY"})
            # With the count rule out of the way, the source rule still declines it.
            loose = {**json.load(open(model)), "fewest_inputs_to_score": 0}
            self.assertEqual(T.score(loose, [bare])[0]["not_scored"], "REQUIRED_SOURCE_MISSING")
            self.assertTrue(0 < got[0]["probability"] < 1)
            self.assertEqual(got[0]["model_id"], json.load(open(out))["model_id"])
            changed = json.load(open(model))
            changed["fewest_inputs_to_score"] = 0
            json.dump(changed, open(model, "w"))
            with self.assertRaisesRegex(SystemExit, "MODEL_FILE_CHANGED"):
                T.main(["score", model, new, scores + "2"])

    def test_text_where_a_number_was_learned_is_not_scored(self):
        rows, _ = dataset(per_day=40)
        frozen = {"model": "logistic", "missing_label_weights": False, "inputs": T.input_names(rows), "dataset_sha256": "x"}
        model = T.artifact_for(rows, frozen, "EXPLORATORY_ONLY")
        bad = {**rows[0], "extended": {**rows[0]["extended"], "wx_wind_speed_kt": "12"}}
        got = T.score(model, [bad])[0]
        self.assertEqual((got["not_scored"], got["mistyped_inputs"], got["probability"]), ("INPUT_TYPE_MISMATCH", ["wx_wind_speed_kt"], None))

    def test_a_dataset_that_differs_from_its_manifest_is_refused(self):
        rows, _ = dataset(per_day=10)
        with tempfile.TemporaryDirectory() as d:
            data, out = (os.path.join(d, n) for n in ("d.jsonl", "r.json"))
            lines(data, rows)
            json.dump({"fileSha256": "0" * 64}, open(data + ".manifest.json", "w"))
            with self.assertRaisesRegex(SystemExit, "DOES_NOT_MATCH_ITS_MANIFEST"):
                T.main(["develop", data, out])

    def test_an_excluded_record_is_never_fitted_or_tested(self):
        rows, _ = dataset()
        bad = {r["releaseRowId"] for r in rows[::7]}
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "d.jsonl")
            lines(path, [{**r, "excluded": "CUTOFF_NOT_VERIFIED"} if r["releaseRowId"] in bad else r for r in rows])
            kept = T.load(path)
        self.assertEqual({r["releaseRowId"] for r in kept}, {r["releaseRowId"] for r in rows} - bad)

    def test_unlabelled_records_are_tried_but_never_change_the_choice(self):
        rows, _ = dataset(per_day=60, unlabelled=0.4)
        report, frozen = T.develop(rows, {})
        found = report["self_training"]
        self.assertEqual(found["status"], "REPORTED_ONLY")
        self.assertEqual(found["unlabelled"], sum(r["split"] == "train" and r["label"] is None for r in rows))
        self.assertEqual(frozen["model"], report["chosen"]["model"])
        self.assertTrue(all(r["label"] is None for r in rows if r["split"] == "train" and r["label"] not in (0, 1)))

    def test_noise_is_not_called_usable(self):
        rows, sealed = dataset(signal=0.0, seed=3)
        report, frozen = T.develop(rows, {})
        self.assertFalse(T.test(rows, sealed, frozen)["claim"] == "USABLE")

    def test_same_data_gives_the_same_report(self):
        rows, _ = dataset(per_day=30)
        self.assertEqual(json.dumps(T.develop(rows, {})[0], sort_keys=True), json.dumps(T.develop(rows, {})[0], sort_keys=True))

    def test_all_labels_no_change_is_reported_not_modelled(self):
        rows, _ = dataset(per_day=5)
        for r in rows:
            r["label"] = 0 if r["label"] is not None else None
        report, frozen = T.develop(rows, {})
        self.assertEqual((report["status"], report["claim"], frozen), ("NO_MODEL_POSSIBLE_ONE_OUTCOME_CLASS", "EXPLORATORY_ONLY", None))

    def test_small_samples_are_exploratory(self):
        self.assertEqual(T.develop(dataset(per_day=10)[0], {})[0]["claim"], "EXPLORATORY_ONLY")

    def test_an_unsealed_label_or_a_row_in_the_wrong_split_stops_it(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "d.jsonl")
            for change, code in (({"label": 1}, "NOT_SEALED"), ({"split": "train"}, "SPLIT_DOES_NOT_MATCH_DAY")):
                rows, _ = dataset(per_day=2)
                rows[-1].update(change)
                lines(path, rows)
                with self.assertRaisesRegex(SystemExit, code):
                    T.load(path)

    def test_validation_values_never_reach_the_encoder(self):
        rows, _ = dataset(per_day=5)
        train = [r for r in rows if r["split"] == "train" and r["label"] is not None]
        before = T.Encoder(train, ["wx_wind_speed_kt"], True).plan
        for r in rows:
            if r["split"] == "validation":
                r["extended"]["wx_wind_speed_kt"] = 1e6
        self.assertEqual(before, T.Encoder(train, ["wx_wind_speed_kt"], True).plan)

    def test_days_with_another_window_shape_are_scored_apart_and_never_fitted(self):
        plan = os.path.join(HERE, "..", "config", "phase6b", "cycle-02", "phase6-source-day-17.json")
        shapes = T.window_shapes(plan)
        self.assertEqual(sorted(d for d, s in shapes.items() if s == "2x2h"), [1, 2, 3])
        known = [r for r in dataset(per_day=40)[0] if r["label"] in (0, 1)]
        names, fitted, real = T.input_names(known), [], T.fit_score
        T.fit_score = lambda m, n, fit, score, w=False: fitted.append({r["studyDay"] for r in fit}) or real(m, n, fit, score, w)
        try:
            out = T.shape_check("logistic", names, known, shapes, False)
        finally:
            T.fit_score = real
        self.assertEqual({k: v["days"] for k, v in out.items()}, {"2x2h": 3, "4h": 5, "up-to-6h": 2})
        self.assertTrue(all("brier_skill" in v for v in out.values()))
        self.assertTrue(all(not days & {1, 2, 3, 10, 11} and max(days) <= 20 for days in fitted))
        self.assertIn("why", T.shape_check("logistic", names, known[:20], shapes, False)["2x2h"])


if __name__ == "__main__":
    unittest.main()
