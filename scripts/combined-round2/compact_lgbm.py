# LightGBM text model -> compact JSON (9 significant digits, enough to round-trip float32 inputs). Parity is tested in Node.
import json, sys
src, dst = sys.argv[1], sys.argv[2]
head, trees, cur = {}, [], None
for line in open(src):
    line = line.strip()
    if line.startswith("Tree="): cur = {}; trees.append(cur); continue
    if line == "end of trees": break
    if "=" not in line: continue
    k, v = line.split("=", 1)
    (cur if cur is not None else head)[k] = v
assert head["objective"].startswith("binary sigmoid:1")
def g(s):
    v = float(s)
    if v == float("inf"): return 1.7976931348623157e308    # LightGBM "inf" threshold: every finite value goes left
    if v == float("-inf"): return -1.7976931348623157e308
    return float("%.9g" % v)
out = {"type": "lightgbm-compact", "features": head["feature_names"].split(" "), "trees": []}
for t in trees:
    assert int(t.get("num_cat", 0)) == 0
    if int(t["num_leaves"]) <= 1:
        out["trees"].append({"v": [g(t["leaf_value"].split(" ")[0])]}); continue
    out["trees"].append({"f": [int(x) for x in t["split_feature"].split()], "t": [g(x) for x in t["threshold"].split()],
                         "d": [int(x) for x in t["decision_type"].split()], "l": [int(x) for x in t["left_child"].split()],
                         "r": [int(x) for x in t["right_child"].split()], "v": [g(x) for x in t["leaf_value"].split()]})
json.dump(out, open(dst, "w"), separators=(",", ":"))
