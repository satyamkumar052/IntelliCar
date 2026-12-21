from pathlib import Path
import joblib
import pandas as pd


class CarRecommendationEngine:
    def __init__(self):
        self.model = None
        self.metadata = None
        directory = Path(__file__).resolve().parents[1] / "trained"
        index = directory / "catalog.joblib"
        if index.is_file():
            self.attributes, self.model, self.metadata = joblib.load(index)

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
        features = self.attributes.transform(pd.DataFrame([criteria]))
        distances, indices = self.model.kneighbors(features, n_neighbors=len(self.metadata))
        rows = self.metadata.iloc[indices[0]].copy()
        # Rank by the number of exact matches, then closeness to the requested budget and seats.
        rows["matches"] = sum(rows[key] == value for key, value in criteria.items())
        rows["distance"] = distances[0]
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
                "rating": float(row["rating"]),
                "reasoning": (
                    f"{row['matches']} of 4 preferences match. "
                    f"{row['seating']} seats, {row['fuel_type']}, "
                    f"{row['budget_range'].lower()} budget, {row['purpose'].lower()} use."
                ),
            })
        return {"recommendations": results}


engine = CarRecommendationEngine()
