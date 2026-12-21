"""Build a nearest-neighbour index of the car catalog for preference matching."""
from pathlib import Path
import json

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler


def train():
    root = Path(__file__).resolve().parent
    catalog = pd.read_csv(root / "data" / "cars_dataset.csv")
    if catalog.empty or catalog.isna().any().any():
        raise ValueError("The car catalog must have complete rows.")
    attributes = ColumnTransformer([
        ("category", OneHotEncoder(handle_unknown="ignore"), ["purpose", "fuel_type"]),
        ("budget", OrdinalEncoder(categories=[["Low", "Medium", "High"]]), ["budget_range"]),
        ("capacity", StandardScaler(), ["seating"]),
    ])
    features = attributes.fit_transform(catalog)
    neighbors = NearestNeighbors(metric="euclidean", algorithm="brute").fit(features)
    directory = root / "trained"
    directory.mkdir(exist_ok=True)
    temp = directory / "catalog.tmp"
    joblib.dump((attributes, neighbors, catalog), temp)
    temp.replace(directory / "catalog.joblib")
    # The web app also deploys on its own, without access to the Python directory.
    web = root.parent / "frontend" / "src"
    if web.is_dir():
        rows = [json.dumps(row, ensure_ascii=False) for row in catalog.to_dict("records")]
        (web / "carCatalog.json").write_text("[\n  " + ",\n  ".join(rows) + "\n]\n", encoding="utf-8")
    print(f"Indexed {len(catalog)} cars.")


if __name__ == "__main__":
    train()
