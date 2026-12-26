"""Compare paired LLM evaluation results and audit duplicate scores."""
import argparse
from pathlib import Path

import pandas as pd

MODELS = ["baseline", "candidate"]
COLUMNS = ["prompt_id", "category", "model", "passed"]


def load_results(path):
    results = pd.read_csv(path, dtype={column: "string" for column in COLUMNS})
    if not set(COLUMNS).issubset(results.columns):
        raise ValueError(f"Expected columns: {', '.join(COLUMNS)}")
    if results[COLUMNS].isna().any().any():
        raise ValueError("Missing values in required columns")
    if not results["passed"].isin(["0", "1"]).all():
        raise ValueError("Pass labels must be 0 or 1")
    if not results["model"].isin(MODELS).all():
        raise ValueError("Unexpected model label")
    if results.groupby("prompt_id")["category"].nunique().gt(1).any():
        raise ValueError("A prompt belongs to multiple categories")
    return results.assign(passed=results["passed"].astype(int))


def paired_results(results):
    audit = results.groupby(["prompt_id", "model"])["passed"].agg(
        row_count="size", distinct_scores="nunique"
    )
    duplicates = audit.loc[audit["row_count"].gt(1)].copy()
    if not duplicates.empty:
        duplicates["type"] = duplicates["distinct_scores"].map(
            {1: "repeated score", 2: "conflicting scores"}
        )
        print("Duplicate prompt/model audit")
        print(duplicates.to_string())
        raise ValueError("Resolve repeated attempts before scoring")

    by_prompt = results.pivot(
        index=["prompt_id", "category"], columns="model", values="passed"
    ).reindex(columns=MODELS)
    return by_prompt.dropna().astype(int), by_prompt[by_prompt.isna().any(axis=1)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path, nargs="?", default=Path(__file__).with_name("sample.csv"))
    args = parser.parse_args()
    try:
        paired, unmatched = paired_results(load_results(args.csv))
        if paired.empty:
            raise ValueError("No shared prompts")
    except (OSError, ValueError) as error:
        parser.exit(1, f"Evaluation failed: {error}\n")

    outcomes = paired["candidate"] - paired["baseline"]
    print(f"Coverage: {len(paired)} shared, {len(unmatched)} unmatched")
    print("Unmatched prompts:", unmatched.index.get_level_values("prompt_id").tolist())
    print("\nOverall pass rates (%)")
    print(paired.mean().mul(100).to_string())
    print("\nPass rates by category (%)")
    print(paired.groupby(level="category").mean().mul(100).to_string())
    print("\nImprovements:", outcomes[outcomes.eq(1)].index.get_level_values("prompt_id").tolist())
    print("Regressions:", outcomes[outcomes.eq(-1)].index.get_level_values("prompt_id").tolist())


if __name__ == "__main__":
    main()
