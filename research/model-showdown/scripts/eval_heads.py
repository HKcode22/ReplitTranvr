import sys, json, numpy as np, pandas as pd
sys.path.insert(0, "scripts"); import evaluate as ev
O = ev.load_outcomes("data/csv/bts_2026_10.csv"); days_all = O.set_index("key").FlightDate
res = {}
for name, path, lab in [("2h_cancel", "out/final/c2/pred_cancel_2026-10.parquet", "y_cancel"), ("2h_material", "out/final/c2/pred_material_2026-10.parquet", "y_material"),
                        ("6h_cancel", "out/final/c6/pred_cancel_2026-10.parquet", "y_cancel"), ("6h_material", "out/final/c6/pred_material_2026-10.parquet", "y_material"),
                        ("24h_cancel", "out/final/c24_blend_cancel.parquet", "y_cancel"), ("24h_material", "out/final/c24_blend_material.parquet", "y_material"),
                        ("2h_murtada_on_cancel", "out/m_full_2h/pred_Gradient_boosted__same_inputs.parquet", "y_cancel"),
                        ("2h_murtada_on_material", "out/m_full_2h/pred_Gradient_boosted__same_inputs.parquet", "y_material"),
                        ("hamza_on_material", "out/pred_hamza_2026_10.csv", "y_material"), ("hamza_on_cancel", "out/pred_hamza_2026_10.csv", "y_cancel")]:
    p = ev.load_pred(path).drop_duplicates("key", keep=False).merge(O, on="key")
    m = ev.metrics(p.p.to_numpy(), p[lab].to_numpy(), p.FlightDate.to_numpy())
    res[name] = m; print(name.ljust(24), "n %d rate %.4f top10 %.3f rec %.3f auc %.3f ap %.3f bs %.3f ece %.3f" % (m["n"], m["rate"], m["top10_precision"], m["top10_recall"], m["auc"], m["avg_precision"], m["brier_skill"], m["ece"]))
json.dump(res, open("out/final/eval_heads.json", "w"), indent=1)
