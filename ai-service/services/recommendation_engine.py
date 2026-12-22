from pathlib import Path
import joblib
import pandas as pd
from train_model import budget_band


class CarRecommendationEngine:
    def __init__(self):
        self.model = None
        self.metadata = None
        directory = Path(__file__).resolve().parents[1] / "trained"
        index = directory / "catalog.joblib"
        if index.is_file():
            self.attributes, self.model, self.metadata = joblib.load(index)

    def _neighbors(self, criteria):
        features = self.attributes.transform(pd.DataFrame([criteria]))
        distances, indices = self.model.kneighbors(features, n_neighbors=len(self.metadata))
        rows = self.metadata.iloc[indices[0]].copy()
        # Squared distances with stable ties also work in the browser during a cold start.
        rows["distance"] = (distances[0] ** 2).round(6)
        return rows

    def match(self, req):
        if self.model is None:
            return {"error": "Run train_model.py before requesting recommendations."}
        rows = self._neighbors({
            "purpose": req.purpose, "fuel_type": req.fuel_type,
            "budget_range": budget_band(req.max_price), "seating": req.seatingCapacity,
        })
        eligible = (rows.price <= req.max_price) & (rows.seating >= req.seatingCapacity)
        if req.purpose != "Any":
            eligible &= (rows.purpose == req.purpose) | (rows.also_for == req.purpose)
        for key in ("fuel_type", "body_style", "transmission", "brand"):
            value = getattr(req, key)
            if value != "Any":
                eligible &= rows[key] == value

        matches = rows.loc[eligible].copy()
        matches["secondary"] = matches.also_for == req.purpose
        matches["catalog_order"] = matches.index
        matches = matches.sort_values(["secondary", "distance", "price", "catalog_order"])
        public = self.metadata.drop(columns=["legacy_rating"]).loc[matches.index]
        return {"recommendations": public.to_dict("records")}

    def recommend(self, purpose: str, budget_range: str, fuel_type: str, seating_capacity: int):
        if self.model is None:
            return {"error": "Run train_model.py before requesting recommendations."}

        aliases = {"Low-Medium": "Low", "Medium-High": "High", "Mid": "Medium"}
        criteria = {
            "purpose": purpose,
            "budget_range": aliases.get(budget_range, budget_range),
            "fuel_type": fuel_type,
            "seating": seating_capacity,
        }
        rows = self._neighbors(criteria)
        # The old UI requires a numeric star rating. Only original rows have one.
        rows = rows.loc[rows.legacy_rating != ""].copy()
        # Rank by the number of exact matches, then closeness to the requested budget and seats.
        rows["matches"] = sum(rows[key] == value for key, value in criteria.items())
        top = rows.sort_values(["matches", "distance", "price"], ascending=[False, True, True]).head(5)
        results = []
        for rank, (_, row) in enumerate(top.iterrows(), 1):
            results.append({
                "rank": rank,
                "car_name": str(row["brand"]) + " " + str(row["model"]),
                "confidence_score": int(row["matches"]) * 25,
                "brand": str(row["brand"]),
                "model": str(row["model"]),
                "fuel_type": str(row["fuel_type"]),
                "segment": str(row["purpose"]),
                "seating": int(row["seating"]),
                "price_inr": float(row["price"]),
                "rating": float(row["legacy_rating"]),
                "reasoning": (
                    f"{row['matches']} of 4 preferences match. "
                    f"{row['seating']} seats, {row['fuel_type']}, "
                    f"{row['budget_range'].lower()} budget, {row['purpose'].lower()} use."
                ),
            })
        return {"recommendations": results}


engine = CarRecommendationEngine()
