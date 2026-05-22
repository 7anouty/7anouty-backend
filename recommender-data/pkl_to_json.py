import argparse
import json
import logging
import pathlib
import pickle
import sys
import time
from typing import Any

import numpy as np

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
log = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def load_pkl(path: pathlib.Path) -> Any:
    log.info("Loading %s …", path)
    with open(path, "rb") as fh:
        return pickle.load(fh)


def vec_to_list(value: Any) -> list[float]:
    """Convert a numpy ndarray (any float dtype) to a plain Python list."""
    if isinstance(value, np.ndarray):
        return value.astype(float).tolist()
    if isinstance(value, list):
        return [float(v) for v in value]
    raise TypeError(f"Expected ndarray or list, got {type(value)}")


def flat_embedding_map(raw: dict) -> dict[str, list[float]]:
    """
    Convert   { key: ndarray }
    to        { key: [float, …] }
    """
    return {k: vec_to_list(v) for k, v in raw.items()}


def save_json(data: Any, path: pathlib.Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, separators=(",", ":"))  # compact — no extra whitespace
    kb = path.stat().st_size / 1024
    log.info("Wrote %s  (%.1f KB)", path, kb)


# ---------------------------------------------------------------------------
# Converters — one per pkl file
# ---------------------------------------------------------------------------

def convert_collaborative(pkl_path: pathlib.Path, out_path: pathlib.Path) -> None:
    """
    collaborative_embeddings.pkl
    Structure: { "user_embeddings": {clientId: ndarray(16,)},
                 "item_embeddings": {productId: ndarray(16,)} }
    →
    {
      "user_embeddings": { clientId: [float×16] },
      "item_embeddings": { productId: [float×16] }
    }
    """
    raw = load_pkl(pkl_path)

    if not isinstance(raw, dict):
        raise ValueError(f"Expected dict, got {type(raw)}")
    if "user_embeddings" not in raw or "item_embeddings" not in raw:
        raise KeyError(
            f"Expected keys 'user_embeddings' and 'item_embeddings', "
            f"found: {list(raw.keys())}"
        )

    out = {
        "user_embeddings": flat_embedding_map(raw["user_embeddings"]),
        "item_embeddings": flat_embedding_map(raw["item_embeddings"]),
    }

    n_users = len(out["user_embeddings"])
    n_items = len(out["item_embeddings"])
    log.info("  collaborative: %d users, %d items", n_users, n_items)
    save_json(out, out_path)


def convert_flat(pkl_path: pathlib.Path, out_path: pathlib.Path, label: str) -> None:
    """
    Converts any flat   { key: ndarray }  pkl to   { key: [float×16] }  JSON.
    Used for: product_content_vecs, user_content_vecs,
              event_embeddings, season_embeddings.
    """
    raw = load_pkl(pkl_path)

    if not isinstance(raw, dict):
        raise ValueError(f"Expected dict, got {type(raw)}")

    out = flat_embedding_map(raw)
    log.info("  %s: %d entries", label, len(out))
    save_json(out, out_path)


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

FILE_MAP = {
    # pkl filename stem  →  (converter, label)
    "collaborative_embeddings": ("collaborative", None),
    "product_content_vecss":     ("flat",          "product_content_vecs"),
    "user_content_vecss":        ("flat",          "user_content_vecs"),
    "event_embeddingss":         ("flat",          "event_embeddings"),
    "season_embeddingss":        ("flat",          "season_embeddings"),
    "preference_embeddingss":        ("flat",          "preference_embeddings")
}


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Convert recommender .pkl files to .json for the NestJS API."
    )
    parser.add_argument(
        "--pkl-dir",
        default=".",
        help="Directory that contains the five .pkl files (default: current dir).",
    )
    parser.add_argument(
        "--out-dir",
        default="recommender-data",
        help="Output directory for .json files (default: ./recommender-data).",
    )
    args = parser.parse_args()

    pkl_dir = pathlib.Path(args.pkl_dir).resolve()
    out_dir = pathlib.Path(args.out_dir).resolve()

    log.info("PKL source : %s", pkl_dir)
    log.info("JSON output: %s", out_dir)

    t0 = time.monotonic()
    errors: list[str] = []

    for stem, (kind, label) in FILE_MAP.items():
        pkl_path = pkl_dir / f"{stem}.pkl"
        out_path = out_dir / f"{stem}.json"

        if not pkl_path.exists():
            msg = f"Missing PKL file: {pkl_path}"
            log.error(msg)
            errors.append(msg)
            continue

        try:
            if kind == "collaborative":
                convert_collaborative(pkl_path, out_path)
            else:
                convert_flat(pkl_path, out_path, label)
        except Exception as exc:  # noqa: BLE001
            msg = f"Failed to convert {pkl_path}: {exc}"
            log.error(msg, exc_info=True)
            errors.append(msg)

    elapsed = time.monotonic() - t0
    if errors:
        log.error("Finished with %d error(s) in %.2fs.", len(errors), elapsed)
        sys.exit(1)
    else:
        log.info("All done in %.2fs. JSON files are in: %s", elapsed, out_dir)


if __name__ == "__main__":
    main()