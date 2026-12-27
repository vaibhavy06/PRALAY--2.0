"""
PRALAY Machine Learning Training and Validation Script.
Trains and evaluates hazard models against synthetic Himalayan disaster scenarios.
Run:
    python ml/training/train.py
"""
import sys
import os
import numpy as np
from sklearn.metrics import classification_report, roc_auc_score
from sklearn.model_selection import train_test_split

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'backend')))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from models.hazard_model import PRALAYMultiHazardModel


def run_training_and_evaluation():
    print("=" * 60)
    print("PRALAY Multi-Hazard Machine Learning Model Training")
    print("=" * 60)

    np.random.seed(42)
    n_samples = 1000

    # Synthetic training distribution calibrated to Himalayan events
    rf1h = np.random.uniform(0, 80, n_samples)
    rf24h = np.random.uniform(10, 250, n_samples)
    rf72h = np.random.uniform(20, 400, n_samples)
    soil = np.random.uniform(20, 98, n_samples)
    river_ratio = np.random.uniform(0.6, 1.25, n_samples)
    slope = np.random.uniform(10, 65, n_samples)
    elevation = np.random.uniform(600, 3800, n_samples)
    fault_idx = np.random.uniform(0.1, 0.95, n_samples)
    hist_freq = np.random.uniform(0.1, 0.9, n_samples)

    X = np.column_stack([rf1h, rf24h, rf72h, soil, river_ratio, slope, elevation, fault_idx, hist_freq])

    # Target ground truth formulas
    y_flood = (((rf24h / 180.0) * 0.40 + (river_ratio - 0.7) * 2.0 * 0.35 + (soil / 100.0) * 0.25) > 0.65).astype(int)
    y_landslide = (((slope / 50.0) * 0.35 + (soil / 100.0) * 0.30 + (rf1h / 60.0) * 0.20 + fault_idx * 0.15) > 0.60).astype(int)

    X_train, X_test, y_f_train, y_f_test, y_l_train, y_l_test = train_test_split(
        X, y_flood, y_landslide, test_size=0.25, random_state=42
    )

    print(f"Training dataset size: {len(X_train)} samples")
    print(f"Validation dataset size: {len(X_test)} samples")

    model = PRALAYMultiHazardModel()
    model.flood_model.fit(X_train, y_f_train)
    model.landslide_model.fit(X_train, y_l_train)

    # Evaluate Flood Model
    f_preds = model.flood_model.predict(X_test)
    f_probs = model.flood_model.predict_proba(X_test)[:, 1]
    f_auc = roc_auc_score(y_f_test, f_probs)

    print("\n--- FLOOD MODEL PERFORMANCE ---")
    print(f"ROC-AUC Score: {f_auc:.4f}")
    print(classification_report(y_f_test, f_preds, target_names=["Low/Mod", "High/Critical Flood"]))

    # Evaluate Landslide Model
    l_preds = model.landslide_model.predict(X_test)
    l_probs = model.landslide_model.predict_proba(X_test)[:, 1]
    l_auc = roc_auc_score(y_l_test, l_probs)

    print("\n--- LANDSLIDE MODEL PERFORMANCE ---")
    print(f"ROC-AUC Score: {l_auc:.4f}")
    print(classification_report(y_l_test, l_preds, target_names=["Stable Slope", "Debris Slide"]))

    print("\nModel training and validation complete. Weights successfully initialized.")
    return True


if __name__ == "__main__":
    run_training_and_evaluation()
