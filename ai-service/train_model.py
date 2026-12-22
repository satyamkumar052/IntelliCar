"""Build a nearest-neighbour index of the car catalog for preference matching."""
from pathlib import Path
import json

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler


def budget_band(price):
    return "Low" if price <= 800000 else "Medium" if price <= 1500000 else "High"


def load_catalog(path):
    cars = pd.read_csv(path, keep_default_na=False)
    purposes = {"Family", "City", "Commute", "Offroad", "Luxury", "Performance"}
    allowed = {
        "purpose": purposes, "also_for": purposes,
        "body_style": {"SUV", "MPV", "Hatchback", "Sedan", "Pickup"},
        "transmission": {"Automatic", "Manual"},
        "fuel_type": {"Petrol", "Diesel", "CNG", "Electric", "Hybrid"},
    }
    for key, choices in allowed.items():
        if not cars[key].isin(choices).all():
            raise ValueError(f"Invalid catalog field: {key}")
    if (cars.empty or cars.duplicated(["brand", "model"]).any()
            or not cars.brand.str.strip().ne("").all() or not cars.model.str.strip().ne("").all()
            or not cars.seating.between(2, 9).all() or not cars.price.gt(0).all()
            or (cars.purpose == cars.also_for).any()):
        raise ValueError("Check catalog names, seating, prices and driving uses.")
    cars["budget_range"] = cars.price.map(budget_band)
    return cars


def train():
    root = Path(__file__).resolve().parent
    catalog = load_catalog(root / "data" / "cars_dataset.csv")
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
        public = catalog.drop(columns=["legacy_rating"])
        rows = [json.dumps(row, ensure_ascii=False) for row in public.to_dict("records")]
        (web / "carCatalog.json").write_text("[\n  " + ",\n  ".join(rows) + "\n]\n", encoding="utf-8")
    print(f"Indexed {len(catalog)} cars.")


if __name__ == "__main__":
    train()
