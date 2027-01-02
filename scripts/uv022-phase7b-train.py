"""Fit and compare the Phase 7B models fixed in UV022_CYCLE2_PREDECLARED_ANALYSIS.md.

    python3 scripts/uv022-phase7b-train.py develop DATASET.jsonl REPORT.json
    python3 scripts/uv022-phase7b-train.py test    DATASET.jsonl TEST_LABELS.jsonl FROZEN.json TEST_REPORT.json
    python3 scripts/uv022-phase7b-train.py score   MODEL.json RECORDS.jsonl SCORES.jsonl

`develop` reads train and validation days only and refuses a file whose test
labels are not sealed. It writes REPORT.json and REPORT.json.frozen.json, the
choice that `test` must use. `test` can be run once per output file.
`develop` also writes REPORT.json.model.json, the fitted model as plain JSON (no
pickle: loading it runs no code), and REPORT.json.release.json, the model
release: which dataset, code, settings and report that model came from. `test`
refuses to run unless it refits exactly the chosen model. `score` gives each 6-hour record a probability,
or none when the record holds less than the model was fitted on, or holds text where the
model learned a number. A score says
nothing about whether the model is good: only the test report does.
Section numbers in comments are sections of the plan.
"""
import hashlib, json, os, sys
import numpy as np

SEED, REPLICATES, HORIZON = 20270106, 1000, "T-6h"          # section 8
FLOOR = {"train": 2000, "validation": 500, "train_positives": 100, "test_each_class": 100, "group_positives": 30}
FOLDS = [((1, 10), (11, 15)), ((1, 15), (16, 20)), ((1, 20), (21, 25))]
AGE_BUCKETS = [(0, 5), (5, 10), (10, 15), (15, 30), (30, 10**9)]
# Inputs that mostly describe how the data was collected (section 11): when the
# board was read, how big it was and how much of it had live data. Board delay
# measures stay in: those describe the airport, not the collection.
COLLECTION = {"reading_minutes_before_cutoff", "provider_update_age_minutes", "board_minutes_before_quarter_hours", "board_departures",
              "board_destinations", "board_operators", "board_live_share_pct", "live_arrival_data", "live_departure_data"}
PERSISTENCE = "previous_hour_late_share_pct"


def fail(code):
    raise SystemExit("UV022_TRAIN_" + code)


def sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def load(path):
    with open(path, encoding="utf8") as f:
        rows = [json.loads(line) for line in f if line.strip()]
    if len({r["releaseRowId"] for r in rows}) != len(rows):
        fail("DUPLICATE_RECORD")
    split_of = lambda d: "train" if d <= 20 else "validation" if d <= 25 else "test"
    for r in rows:
        if r["split"] != split_of(r["studyDay"]):
            fail("SPLIT_DOES_NOT_MATCH_DAY")
        if r["split"] == "test" and (r["label"] is not None or not r["labelSealed"]):
            fail("TEST_LABELS_NOT_SEALED")
    # A record that was never confirmed as saved in time is not fitted, tuned on
    # or tested, even if a label for it is supplied from outside.
    return [r for r in rows if not r.get("excluded")]


def value(row, name):
    v = (row.get("features") or {}).get(name)
    return (row.get("extended") or {}).get(name) if v is None else v


class Encoder:
    """Numbers and category levels, learned from the fitting rows only."""

    def __init__(self, rows, names, impute):
        self.impute, self.plan = impute, []
        for n in names:
            seen = [value(r, n) for r in rows if value(r, n) is not None]
            if not seen:
                continue
            if all(isinstance(v, (int, float)) for v in seen):
                a = np.array(seen, float)
                self.plan.append((n, None, float(np.median(a)), float(a.mean()), float(a.std()) or 1.0))
            else:
                levels, counts = np.unique([str(v) for v in seen], return_counts=True)
                keep = [str(x) for x in levels[np.argsort(-counts, kind="stable")][:30]]
                self.plan.append((n, keep, None, None, None))
        self.columns = []
        for n, levels, *_ in self.plan:
            self.columns += [n] if levels is None else [n + "=" + x for x in levels]
            if impute:
                self.columns.append(n + "__missing")

    def __call__(self, rows):
        out = []
        for n, levels, median, mean, sd in self.plan:
            raw = [value(r, n) for r in rows]
            gone = np.array([v is None for v in raw], float)
            if levels is None:
                x = np.array([float(v) if isinstance(v, (int, float)) else np.nan for v in raw])
                if self.impute:
                    x = (np.where(np.isnan(x), median, x) - mean) / sd
                out.append(x)
            else:
                for level in levels:
                    hit = np.array([float(v is not None and str(v) == level) for v in raw])
                    out.append(hit if self.impute else np.where(gone == 1, np.nan, hit))
            if self.impute:
                out.append(gone)
        return np.column_stack(out) if out else np.zeros((len(rows), 0))


# ---- models (section 5) -----------------------------------------------------
class BaseRate:
    def fit(self, rows, y, w):
        self.p = float(np.average(y, weights=w))
        return self

    def predict(self, rows):
        return np.full(len(rows), self.p)


class GroupRate:
    """Rate by airport class and local hour, pulled toward the base rate."""

    keys, strength = ("origin_size_class", "departure_hour_local"), 20.0

    def _key(self, r):
        return tuple(str(value(r, n)) for n in self.keys)

    def fit(self, rows, y, w):
        self.base, sums = float(np.average(y, weights=w)), {}
        for r, yi, wi in zip(rows, y, w):
            s = sums.setdefault(self._key(r), [0.0, 0.0])
            s[0] += yi * wi
            s[1] += wi
        self.rate = {k: (a + self.strength * self.base) / (n + self.strength) for k, (a, n) in sums.items()}
        return self

    def predict(self, rows):
        return np.array([self.rate.get(self._key(r), self.base) for r in rows])


class Logistic:
    def __init__(self, names):
        self.names = names

    def fit(self, rows, y, w):
        from sklearn.linear_model import LogisticRegression
        self.encode = Encoder(rows, self.names, True)
        x = self.encode(rows)
        self.constant = float(np.average(y, weights=w))
        self.model = LogisticRegression(C=0.1, max_iter=2000).fit(x, y, sample_weight=w) if x.shape[1] and len(set(y)) == 2 else None
        return self

    def predict(self, rows):
        return self.model.predict_proba(self.encode(rows))[:, 1] if self.model else np.full(len(rows), self.constant)


class Trees:
    def __init__(self, names, impute):
        self.names, self.impute = names, impute

    def fit(self, rows, y, w):
        import xgboost
        self.encode = Encoder(rows, self.names, self.impute)
        x = self.encode(rows)
        self.constant = float(np.average(y, weights=w))
        self.model = xgboost.XGBClassifier(
            n_estimators=200, max_depth=3, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, min_child_weight=5,
            reg_lambda=5.0, tree_method="hist", n_jobs=1, random_state=SEED, eval_metric="logloss",
        ).fit(x, y, sample_weight=w) if x.shape[1] and len(set(y)) == 2 else None
        return self

    def predict(self, rows):
        return self.model.predict_proba(self.encode(rows))[:, 1].astype(float) if self.model else np.full(len(rows), self.constant)


# ---- the saved model ----------------------------------------------------------
def present(row, names):
    return sum(value(row, n) is not None for n in names)


def pack(name, model):
    """A fitted model as numbers and text."""
    if name == "base_rate":
        return {"p": model.p}
    if name == "group_rate":
        return {"base": model.base, "rate": [[list(k), v] for k, v in sorted(model.rate.items())]}
    out = {"constant": model.constant, "impute": model.encode.impute, "plan": [list(x) for x in model.encode.plan]}
    if model.model is not None and name.startswith("trees"):
        out["booster"] = bytes(model.model.get_booster().save_raw(raw_format="json")).decode("utf8")
    elif model.model is not None:
        out["coefficients"], out["intercept"] = model.model.coef_[0].tolist(), float(model.model.intercept_[0])
    return out


def predict_saved(artifact, rows):
    name, p = artifact["model"], artifact["parameters"]
    if name == "base_rate":
        return np.full(len(rows), p["p"])
    if name == "group_rate":
        rate = {tuple(k): v for k, v in p["rate"]}
        return np.array([rate.get(GroupRate()._key(r), p["base"]) for r in rows])
    encode = Encoder.__new__(Encoder)
    encode.impute, encode.plan = p["impute"], [tuple(x) for x in p["plan"]]
    if "booster" in p:
        import xgboost
        booster = xgboost.Booster()
        booster.load_model(bytearray(p["booster"], "utf8"))
        return booster.predict(xgboost.DMatrix(encode(rows), missing=np.nan)).astype(float)
    if "coefficients" in p:
        return 1 / (1 + np.exp(-(encode(rows) @ np.array(p["coefficients"]) + p["intercept"])))
    return np.full(len(rows), p["constant"])


def identity(artifact):
    body = {k: v for k, v in artifact.items() if k not in ("model_id", "release_id")}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()).hexdigest()


def artifact_for(rows, frozen, claim, registry={}):
    """The chosen model, fitted on the training days exactly as `test` fits it."""
    train = [r for r in rows if r["horizon"] == HORIZON and r["split"] == "train" and r["label"] in (0, 1)]
    y, w, _ = arrays(train, frozen["missing_label_weights"])
    model = make(frozen["model"], frozen["inputs"]).fit(train, y, w)
    # A record with fewer inputs than 99 in 100 training records had is not scored.
    floor = int(np.percentile([present(r, frozen["inputs"]) for r in train], 1, method="lower"))
    # So is one with nothing at all from a source that 99 in 100 training records had.
    required = {f: members for f, members in families(frozen["inputs"], registry).items()
                if np.mean([present(r, members) > 0 for r in train]) >= 0.99}
    out = {"schema": "uv022.phase7b.model.v1", "horizon": HORIZON, "target": "departure schedule revised by 15 minutes or more",
           "model": frozen["model"], "inputs": frozen["inputs"], "fewest_inputs_to_score": max(1, floor), "required_families": required, "parameters": pack(frozen["model"], model),
           "dataset_sha256": frozen["dataset_sha256"], "training_rows": len(train), "seed": SEED, "development_claim": claim}
    # Loading it must give what was fitted.
    if not np.allclose(predict_saved(out, train), model.predict(train), atol=1e-6):
        fail("SAVED_MODEL_DIFFERS")
    return {**out, "model_id": identity(out)}


def load_model(path):
    with open(path, encoding="utf8") as f:
        artifact = json.load(f)
    if artifact.get("schema") != "uv022.phase7b.model.v1" or artifact.get("model_id") != identity(artifact):
        fail("MODEL_FILE_CHANGED")
    return artifact


def wrong_types(artifact, row):
    """Inputs the model learned as numbers that this record holds as something else.
    They would otherwise be filled in as missing without anyone knowing."""
    numeric = [p[0] for p in artifact["parameters"].get("plan", []) if p[1] is None]
    return sorted(n for n in numeric if value(row, n) is not None and not (isinstance(value(row, n), (int, float)) and np.isfinite(value(row, n))))


def release_for(data_path, root, artifact, report_path):
    """A model release's own identity (Phase 7B section 4)."""
    from importlib.metadata import PackageNotFoundError, version

    def installed(name):
        try:
            return version(name)
        except PackageNotFoundError:
            return None

    dataset_release, manifest = None, data_path + ".manifest.json"
    if os.path.exists(manifest):
        with open(manifest, encoding="utf8") as f:
            stated = json.load(f)
        if stated.get("fileSha256") != artifact["dataset_sha256"]:
            fail("DATASET_DOES_NOT_MATCH_ITS_MANIFEST")
        dataset_release = {"releaseId": stated.get("releaseId"), "codeSha": stated.get("codeSha"),
                           "inputContractSha256": stated.get("inputContractSha256")}
    base = os.path.join(root, "config", "phase6b")
    code = {"scripts/uv022-phase7b-train.py": sha256(os.path.abspath(__file__))}
    code.update({"config/phase6b/" + f: sha256(os.path.join(base, f)) for f in sorted(os.listdir(base))
                 if f.startswith("extended-features") and f.endswith(".json")})
    out = {"schema": "uv022.phase7b.model-release.v1", "model_id": artifact["model_id"], "claim": artifact["development_claim"],
           "dataset_sha256": artifact["dataset_sha256"], "dataset_release": dataset_release, "code": code,
           "settings": {"seed": SEED, "replicates": REPLICATES, "horizon": HORIZON, "floor": FLOOR, "folds": FOLDS, "age_buckets": AGE_BUCKETS},
           "libraries": {"python": sys.version.split()[0], **{n: installed(n) for n in ("numpy", "scikit-learn", "xgboost")}},
           "development_report_sha256": sha256(report_path), "use": "RESEARCH_ONLY"}
    out = json.loads(json.dumps(out))
    return {**out, "release_id": identity(out)}


def score(artifact, rows):
    out = []
    for r in rows:
        have = present(r, artifact["inputs"])
        missing = sorted(f for f, members in artifact.get("required_families", {}).items() if not present(r, members))
        mistyped = wrong_types(artifact, r)
        why = ("OTHER_HORIZON" if r.get("horizon") != artifact["horizon"] else "INPUT_TYPE_MISMATCH" if mistyped
               else "TOO_FEW_INPUTS" if have < artifact["fewest_inputs_to_score"]
               else "REQUIRED_SOURCE_MISSING" if missing else None)
        p = None if why else float(predict_saved(artifact, [r])[0])
        if p is not None and not 0 <= p <= 1:  # also catches not-a-number
            p, why = None, "NO_USABLE_PROBABILITY"
        out.append({"releaseRowId": r.get("releaseRowId"), "model_id": artifact["model_id"], "inputs_present": have,
                    "inputs_used_by_model": len(artifact["inputs"]), "probability": p, "not_scored": why, "missing_sources": missing, "mistyped_inputs": mistyped,
                    # Approval for product use is a separate, later decision.
                    "use": "RESEARCH_ONLY"})
    return out


def make(name, names):
    return {"base_rate": lambda: BaseRate(), "group_rate": lambda: GroupRate(),
            "persistence": lambda: Logistic([n for n in names if n == PERSISTENCE]),
            "logistic": lambda: Logistic(names), "trees_native_missing": lambda: Trees(names, False),
            "trees_imputed": lambda: Trees(names, True)}[name]()


MODELS = ("base_rate", "group_rate", "persistence", "logistic", "trees_native_missing", "trees_imputed")


# ---- measures (sections 5, 8, 9) -------------------------------------------
def ece(y, p, bins=15):
    at = np.minimum((p * bins).astype(int), bins - 1)
    return float(sum(abs(y[at == b].mean() - p[at == b].mean()) * (at == b).mean() for b in range(bins) if (at == b).any()))


def measures(y, p, reference):
    from sklearn.metrics import average_precision_score
    q = np.clip(p, 1e-6, 1 - 1e-6)
    brier, base = float(np.mean((p - y) ** 2)), float(np.mean((reference - y) ** 2))
    return {"rows": len(y), "positives": int(y.sum()), "brier": brier, "brier_skill": 1 - brier / base if base > 0 else None,
            "log_loss": float(-np.mean(y * np.log(q) + (1 - y) * np.log(1 - q))), "ece": ece(y, p),
            "pr_auc": float(average_precision_score(y, p)) if 0 < y.sum() < len(y) else None}


def day_interval(days, y, p, reference):
    """95% interval of the Brier skill, resampling whole study days."""
    rng, unique = np.random.default_rng(SEED), np.unique(days)
    if len(unique) < 2:
        return None
    a = np.array([np.sum((p - y)[days == d] ** 2) for d in unique])
    b = np.array([np.sum((reference - y)[days == d] ** 2) for d in unique])
    pick = rng.integers(0, len(unique), (REPLICATES, len(unique)))
    low, high = np.percentile(1 - a[pick].sum(1) / np.maximum(b[pick].sum(1), 1e-12), [2.5, 97.5])
    return [float(low), float(high)]


def wilson(k, n, z=1.959964):
    if not n:
        return None
    c, h = (k + z * z / 2) / (n + z * z), z * ((k * (n - k) / n + z * z / 4) ** 0.5) / (n + z * z)
    return [c - h, c + h]


def design_effect(y, days):
    """1 + (m - 1) * rho, with rho from a one-way analysis of variance by day."""
    groups = [y[days == d] for d in np.unique(days)]
    k, n = len(groups), len(y)
    if k < 2 or n <= k:
        return None
    m = (n - sum(len(g) ** 2 for g in groups) / n) / (k - 1)
    between = sum(len(g) * (g.mean() - y.mean()) ** 2 for g in groups) / (k - 1)
    within = sum(((g - g.mean()) ** 2).sum() for g in groups) / (n - k)
    spread = between + (m - 1) * within
    rho = max(0.0, float((between - within) / spread)) if spread > 0 else 0.0
    return {"rho": rho, "design_effect": 1 + (n / k - 1) * rho, "effective_rows": n / (1 + (n / k - 1) * rho)}


# ---- development ------------------------------------------------------------
def arrays(rows, weighted):
    y = np.array([r["label"] for r in rows], float)
    w = np.array([(r.get("labelWeight") or 1.0) if weighted else 1.0 for r in rows], float)
    return y, w, np.array([r["studyDay"] for r in rows])


def fit_score(name, names, fit_rows, score_rows, weighted=False):
    y, w, _ = arrays(fit_rows, weighted)
    model, base = make(name, names).fit(fit_rows, y, w), BaseRate().fit(fit_rows, y, np.ones(len(y)))
    ys, _, days = arrays(score_rows, False)
    p, ref = model.predict(score_rows), base.predict(score_rows)
    return model, p, {**measures(ys, p, ref), "brier_skill_interval": day_interval(days, ys, p, ref)}


def between(rows, days):
    return [r for r in rows if days[0] <= r["studyDay"] <= days[1]]


def input_names(rows):
    return sorted({n for r in rows for part in (r.get("features"), r.get("extended")) for n in (part or {})})


def families(names, registry):
    out = {}
    for n in names:
        out.setdefault(registry.get(n, "SIGNED_RECORD"), []).append(n)
    return out


def registry_sources(root):
    out, base = {}, os.path.join(root, "config", "phase6b")
    for f in sorted(os.listdir(base)):
        if f.startswith("extended-features") and f.endswith(".json"):
            with open(os.path.join(base, f), encoding="utf8") as h:
                parts = json.load(h).get("features")
            for x in parts if isinstance(parts, list) else []:
                out[x["name"]] = ("DESTINATION_" if x["name"].startswith("destination_") else "") + x["source"]
    return out


def window_shapes(path):
    """Run day -> window shape, from a cycle's signed day plan file."""
    with open(path, encoding="utf8") as h:
        days = json.load(h)["reviewedOrdinaryDayEnvelope"]["envelope"]["days"]
    return {d["runDayIndex"]: d["windowShape"] for d in days}


def shape_check(name, names, known, shapes, weighted):
    """Section 13: fit on one-window days, score days of each other shape beside held-out one-window days."""
    usual = [r for r in known if shapes.get(r["studyDay"]) == "4h"]
    fit, same = ([r for r in usual if r["split"] == s] for s in ("train", "validation"))
    out = {}
    for shape in sorted(set(shapes.values())):
        rows = same if shape == "4h" else [r for r in known if shapes.get(r["studyDay"]) == shape]
        out[shape] = {"rows": len(rows), "days": len({r["studyDay"] for r in rows}),
                      **({"brier_skill": fit_score(name, names, fit, rows, weighted)[2]["brier_skill"]}
                         if len(rows) >= 30 and len({r["label"] for r in fit}) == 2 else {"why": "too few labelled rows"})}
    return out


def self_training(name, names, train, val, unlabelled):
    """What unlabelled training records would add: guess the labels the model is
    sure of, refit with them at low weight, and score on validation. Reported
    only; it never changes the chosen model, and no guess is kept as a label."""
    if not unlabelled:
        return {"status": "NO_UNLABELLED_TRAINING_RECORDS"}
    p = make(name, names).fit(train, *arrays(train, False)[:2]).predict(unlabelled)
    sure = [{**r, "label": int(q >= 0.5), "labelWeight": 0.3} for r, q in zip(unlabelled, p) if q >= 0.9 or q <= 0.1]
    base = fit_score(name, names, train, val)[2]["brier"]
    more = fit_score(name, names, [{**r, "labelWeight": 1.0} for r in train] + sure, val, True)[2]["brier"]
    return {"status": "REPORTED_ONLY", "unlabelled": len(unlabelled), "guessed": len(sure),
            "brier_labelled_only": base, "brier_with_guesses": more, "helped": bool(more < base)}


def develop(rows, registry, shapes=None):
    six = [r for r in rows if r["horizon"] == HORIZON and r["split"] != "test"]
    known = [r for r in six if r["label"] in (0, 1)]
    train, val = ([r for r in known if r["split"] == s] for s in ("train", "validation"))
    positives = sum(r["label"] for r in train)
    counts = {s: {"records": sum(r["split"] == s for r in six), "labelled": len(k), "positives": sum(r["label"] for r in k),
                  "base_rate_interval": wilson(sum(r["label"] for r in k), len(k))} for s, k in (("train", train), ("validation", val))}
    enough = len(train) >= FLOOR["train"] and len(val) >= FLOOR["validation"] and positives >= FLOOR["train_positives"]
    report = {"counts": counts, "claim": "MINIMUM_SAMPLE_MET" if enough else "EXPLORATORY_ONLY", "test_rows_read": 0}
    # With one class there is nothing to separate. Section 1: report it, change nothing.
    if not val or len({r["label"] for r in train}) < 2:
        return {**report, "status": "NO_MODEL_POSSIBLE_ONE_OUTCOME_CLASS"}, None
    names = input_names(train)
    y, _, days = arrays(train, False)
    report["within_day_correlation"] = design_effect(y, days)
    report["validation"] = {m: fit_score(m, names, train, val)[2] for m in MODELS}
    report["rolling_folds"] = {m: [fit_score(m, names, between(known, a), between(known, b))[2]["brier_skill"]
                                   if between(known, b) and between(known, a) else None for a, b in FOLDS] for m in MODELS}
    # Lowest validation Brier score; an earlier, simpler model wins a tie (section 5).
    best = min(MODELS, key=lambda m: (round(report["validation"][m]["brier"], 6), MODELS.index(m)))
    # Weights for missing labels are used only if no worse on validation (section 10).
    weighted = False
    if any(r.get("labelWeight") for r in train):
        score = fit_score(best, names, train, val, True)[2]
        report["with_missing_label_weights"] = score
        weighted = score["brier"] <= report["validation"][best]["brier"]
    bv = report["validation"]
    report["chosen"] = {"model": best, "missing_label_weights": weighted,
                        "beats_persistence": bv[best]["brier"] < bv["persistence"]["brier"],
                        "beats_group_rate": bv[best]["brier"] < bv["group_rate"]["brier"]}
    _, p, _ = fit_score(best, names, train, val, weighted)
    yv, _, _ = arrays(val, False)
    # Does it work through how we collected the data (section 11)?
    kept = [n for n in names if n not in COLLECTION]
    report["without_collection_inputs"] = fit_score(best, kept, train, val, weighted)[2]
    # What each source adds: the score with that source taken away.
    report["without_source"] = {f: fit_score(best, [n for n in names if n not in members], train, val, weighted)[2]["brier_skill"]
                                for f, members in families(names, registry).items() if len(members) < len(names)}
    # Learning curve (section 12).
    report["learning_curve"] = [{"train_days": d, "rows": len(part), "brier_skill": fit_score(best, names, part, val, weighted)[2]["brier_skill"]}
                                for d in (5, 10, 15, 20) for part in [between(train, (1, d))] if part]
    # Regions the model never saw (section 8).
    report["unseen_region"] = {}
    for region in sorted({str(value(r, "origin_world_region")) for r in known}):
        out, rest = ([r for r in known if (str(value(r, "origin_world_region")) == region) == same] for same in (True, False))
        report["unseen_region"][region] = {"rows": len(out), **({"brier_skill": fit_score(best, names, rest, out, weighted)[2]["brier_skill"]}
                                                               if len(out) >= 30 and rest else {"why": "fewer than 30 labelled rows"})}
    report["by_window_shape"] = shape_check(best, names, known, shapes, weighted) if shapes else "NOT_RUN_NO_DAY_PLAN_GIVEN"
    ages = [value(r, "reading_minutes_before_cutoff") for r in val]
    report["by_age_of_information"] = [{"minutes": [lo, hi if hi < 10**9 else None], "rows": int(at.sum()),
                                        "brier": float(np.mean((p - yv)[at] ** 2)) if at.any() else None}
                                       for lo, hi in AGE_BUCKETS for at in [np.array([a is not None and lo <= a < hi for a in ages])]]
    # What the missing labels could hide: every one of them "no", then every one "yes".
    missing = [r for r in six if r["split"] == "validation" and r["label"] not in (0, 1)]
    if missing:
        model = make(best, names).fit(train, *arrays(train, weighted)[:2])
        q = np.concatenate([p, model.predict(missing)])
        report["missing_label_bounds"] = {k: float(np.mean((q - np.concatenate([yv, np.full(len(missing), v)])) ** 2)) for k, v in (("brier_if_all_no", 0.0), ("brier_if_all_yes", 1.0))}
    report["self_training"] = self_training(best, names, train, val,
                                            [r for r in six if r["split"] == "train" and r["label"] not in (0, 1)])
    frozen = {"schema": "uv022.phase7b.frozen-choice.v1", "model": best, "missing_label_weights": weighted, "inputs": names, "seed": SEED}
    return {**report, "status": "DEVELOPMENT_COMPLETE"}, frozen


# ---- the one look at the test days -----------------------------------------
def test(rows, labels, frozen):
    given = {x["releaseRowId"]: x["label"] for x in labels}
    six = [r for r in rows if r["horizon"] == HORIZON]
    train = [r for r in six if r["split"] == "train" and r["label"] in (0, 1)]
    held = [{**r, "label": given[r["releaseRowId"]]} for r in six if r["split"] == "test" and given.get(r["releaseRowId"]) in (0, 1)]
    if not held:
        fail("NO_TEST_LABELS")
    _, p, score = fit_score(frozen["model"], frozen["inputs"], train, held, frozen["missing_label_weights"])
    y, _, days = arrays(held, False)
    groups = {}
    for key in ("origin_world_region", "origin_size_class"):
        for v in sorted({str(value(r, key)) for r in held}):
            at = np.array([str(value(r, key)) == v for r in held])
            if y[at].sum() >= FLOOR["group_positives"]:
                groups[key + "=" + v] = measures(y[at], p[at], np.full(int(at.sum()), y[at].mean()))["brier_skill"]
    base, interval = float(y.mean()), score["brier_skill_interval"]
    ones = sum(r["label"] for r in train)
    gates = {"sample": bool(len(train) >= FLOOR["train"] and ones >= FLOOR["train_positives"] and min(y.sum(), len(y) - y.sum()) >= FLOOR["test_each_class"]),
             "better_than_base_rate": bool(score["brier_skill"] and score["brier_skill"] > 0 and interval and interval[0] > 0),
             "calibrated": bool(score["ece"] <= (0.05 if base >= 0.05 else base)),
             "no_group_worse": all(v is None or v >= 0 for v in groups.values())}
    return {"status": "TEST_COMPLETE", "score": score, "groups": groups, "gates": gates,
            "claim": "USABLE" if all(gates.values()) else "EXPLORATORY_ONLY"}


def write_new(path, value):
    with open(path, "x", encoding="utf8") as f:
        json.dump(value, f, indent=1, sort_keys=True, allow_nan=False)
        f.write("\n")


def main(argv):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if len(argv) in (3, 4) and argv[0] == "develop":
        for p in (argv[2], argv[2] + ".frozen.json", argv[2] + ".model.json", argv[2] + ".release.json"):
            if os.path.exists(p):
                fail("OUTPUT_EXISTS")
        report, frozen = develop(load(argv[1]), registry_sources(root), window_shapes(argv[3]) if len(argv) == 4 else None)
        report["dataset_sha256"] = sha256(argv[1])
        if frozen:
            frozen["dataset_sha256"] = report["dataset_sha256"]
            artifact = artifact_for(load(argv[1]), frozen, report["claim"], registry_sources(root))
            report["model_id"] = frozen["model_id"] = artifact["model_id"]
            frozen["development_claim"] = artifact["development_claim"]
            write_new(argv[2] + ".model.json", artifact)
            write_new(argv[2] + ".frozen.json", frozen)
        write_new(argv[2], report)
        if frozen:
            write_new(argv[2] + ".release.json", release_for(argv[1], root, artifact, argv[2]))
        print(json.dumps({"status": report["status"], "claim": report["claim"], "chosen": report.get("chosen")}))
    elif len(argv) == 5 and argv[0] == "test":
        if os.path.exists(argv[4]):
            fail("TEST_ALREADY_OPENED")
        with open(argv[3], encoding="utf8") as f:
            frozen = json.load(f)
        if frozen["dataset_sha256"] != sha256(argv[1]):
            fail("DATASET_CHANGED_AFTER_THE_CHOICE")
        # Refit before the sealed labels are opened: a different model (changed code,
        # registry or library) must not use up the one look.
        rows = load(argv[1])
        refit = artifact_for(rows, frozen, frozen.get("development_claim"), registry_sources(root))["model_id"]
        if refit != frozen.get("model_id"):
            fail("EVALUATED_MODEL_DIFFERS_FROM_THE_CHOSEN_ONE")
        with open(argv[2], encoding="utf8") as f:
            labels = [json.loads(line) for line in f if line.strip()]
        report = {**test(rows, labels, frozen), "model_id": refit, "script_sha256": sha256(os.path.abspath(__file__))}
        write_new(argv[4], {**report, "dataset_sha256": frozen["dataset_sha256"], "frozen_sha256": sha256(argv[3])})
        print(json.dumps({"status": report["status"], "claim": report["claim"], "gates": report["gates"]}))
    elif len(argv) == 4 and argv[0] == "score":
        if os.path.exists(argv[3]):
            fail("OUTPUT_EXISTS")
        with open(argv[2], encoding="utf8") as f:
            rows = [json.loads(line) for line in f if line.strip()]
        scored = score(load_model(argv[1]), rows)
        with open(argv[3], "x", encoding="utf8") as f:
            f.writelines(json.dumps(x, sort_keys=True, allow_nan=False) + "\n" for x in scored)
        print(json.dumps({"rows": len(scored), "scored": sum(x["probability"] is not None for x in scored)}))
    else:
        fail("USAGE")


if __name__ == "__main__":
    main(sys.argv[1:])
