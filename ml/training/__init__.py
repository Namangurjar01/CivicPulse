"""CivicPulse ML Training Package.

Houses pipelines and training routines for machine learning models:
- category_classifier: Pipeline for training text classification models (TF-IDF + Classifier).
- hotspot_clustering: Spatial DBSCAN clustering routines for detecting complaint density.
- vulnerability_model: Ward infrastructure vulnerability scoring model.
"""

from typing import List

__all__: List[str] = [
    "train_category_classifier",
    "run_hotspot_clustering",
    "train_vulnerability_model",
]


def train_category_classifier(data_path: str, model_output_path: str) -> dict:
    """Train multiclass NLP model for civic issue category assignment."""
    raise NotImplementedError("ML training will be implemented in Part 2.")


def run_hotspot_clustering(coordinates: list, eps_meters: float, min_samples: int) -> list:
    """Execute DBSCAN clustering over spatial coordinates to identify dense problem pockets."""
    raise NotImplementedError("ML training will be implemented in Part 2.")


def train_vulnerability_model(features_path: str, model_output_path: str) -> dict:
    """Train ward infrastructure vulnerability index model."""
    raise NotImplementedError("ML training will be implemented in Part 2.")
