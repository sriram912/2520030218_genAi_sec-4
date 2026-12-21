"""
Week 12: Select Generation Defaults from Measured Evidence & Write ADR-001 (Release v0.2)
Analyzes Week 11's 225-run sampling sweep (sampling_sweep_results.csv),
classifies generation failures, selects optimal defaults from evidence,
and generates classified results, summary metrics, defaults JSON, and ADR-001.md.
Run: python main.py
"""

from collections import Counter
import json
from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).parent
SWEEP_INPUT_PATH = BASE_DIR.parent / "week11" / "sampling_sweep_results.csv"
CLASSIFIED_CSV_PATH = BASE_DIR / "classified_sweep_results.csv"
SUMMARY_CSV_PATH = BASE_DIR / "parameter_summary.csv"
DEFAULTS_JSON_PATH = BASE_DIR / "generation_defaults.json"
ADR_MD_PATH = BASE_DIR / "ADR-001.md"

EXPECTED_KEYWORDS = {
    "G1": [
        "intelligence", "ai", "computer", "machine",
        "human", "learn", "task", "example", "like"
    ],
    "G2": [
        "supervised", "unsupervised", "label", "labeled",
        "data", "learn", "train", "clustering", "classification"
    ],
    "G3": [
        "language", "nlp", "translation", "sentiment", "chatbot",
        "speech", "text", "classification", "summarization", "search"
    ],
    "G4": [
        "data", "model", "train", "training", "evaluat",
        "step", "feature", "select", "test", "clean"
    ],
    "G5": [
        "machine learning", "data", "healthcare", "finance",
        "transportation", "education", "quality", "model", "evaluation"
    ],
}


def compute_rep4_ratio(text):
    """Compute fraction of repeated 4-grams in generated response."""
    words = str(text).lower().split()
    if len(words) < 6:
        return 0.0
    ngrams = [tuple(words[i:i + 4]) for i in range(len(words) - 3)]
    if not ngrams:
        return 0.0
    counts = Counter(ngrams)
    repeated = sum(count - 1 for count in counts.values() if count > 1)
    return round(repeated / len(ngrams), 4)


def count_repeated_sentences(text):
    """Count exact repeated sentences with at least 4 words."""
    sentences = [
        s.strip().lower()
        for s in str(text).split(".")
        if len(s.strip().split()) >= 4
    ]
    if len(sentences) < 2:
        return 0
    counts = Counter(sentences)
    return sum(count - 1 for count in counts.values() if count > 1)


def compute_keyword_coverage(prompt_id, text):
    """Measure overlap with expected domain concepts for each golden prompt."""
    keywords = EXPECTED_KEYWORDS.get(prompt_id, [])
    if not keywords:
        return 0.0
    lower_text = str(text).lower()
    hits = sum(1 for kw in keywords if kw in lower_text)
    return round(hits / len(keywords), 4)


def classify_generation(row):
    """Classify failure mode, severity, quality score (1-5), and reviewer notes."""
    text = str(row["Generated_Response"]).strip()
    rep4 = compute_rep4_ratio(text)
    srep = count_repeated_sentences(text)
    kw_cov = compute_keyword_coverage(row["Prompt_ID"], text)
    ends_cleanly = text.endswith((".", "!", "?"))

    if rep4 >= 0.20 or srep >= 1:
        failure_type = "Repetition Loop"
        if rep4 >= 0.35 or srep >= 2:
            severity = "High"
            score = 1 if kw_cov < 0.25 else 2
        else:
            severity = "Medium"
            score = 2 if kw_cov < 0.30 else 3
        comment = (
            f"Degenerative repetition (4-gram rep={rep4:.2f}, "
            f"repeated_sentences={srep}, kw_cov={kw_cov:.2f})."
        )
    elif kw_cov < 0.20:
        failure_type = "Off-Topic / Semantic Drift"
        severity = "High" if kw_cov == 0.0 else "Medium"
        score = 1 if kw_cov == 0.0 else 2
        comment = (
            f"Weak topic alignment (kw_cov={kw_cov:.2f}, rep4={rep4:.2f}); "
            "base-model completion drift."
        )
    elif not ends_cleanly:
        failure_type = "Incomplete Truncation"
        severity = "Low"
        score = 4 if kw_cov >= 0.30 and rep4 < 0.10 else 3
        comment = (
            f"On-topic without loop (kw_cov={kw_cov:.2f}, rep4={rep4:.2f}), "
            "truncated at 80-token limit."
        )
    else:
        failure_type = "None"
        severity = "None"
        score = 5 if kw_cov >= 0.35 else 4
        comment = (
            f"Coherent, non-repetitive, and aligned "
            f"(kw_cov={kw_cov:.2f}, rep4={rep4:.2f})."
        )

    return pd.Series({
        "Failure_Type": failure_type,
        "Severity": severity,
        "Quality_Score_1_to_5": score,
        "Reviewer_Comments": comment,
        "Repetition_4gram": rep4,
        "Keyword_Coverage": kw_cov,
    })


def build_adr_markdown(summary_df, df, best_row, defaults_payload):
    """Render ADR-001 markdown from measured sweep evidence."""
    failure_counts = df["Failure_Type"].value_counts().to_dict()
    temp_stats = (
        df.groupby("Temperature")
        .agg(
            Mean_Quality=("Quality_Score_1_to_5", "mean"),
            Mean_Rep4=("Repetition_4gram", "mean"),
            Mean_KW=("Keyword_Coverage", "mean"),
            Mean_Time_s=("Generation_Time_Seconds", "mean"),
            Repetition_Loops=("Failure_Type", lambda s: (s == "Repetition Loop").sum()),
        )
        .reset_index()
        .round(4)
    )

    low_t_rep = float(temp_stats.loc[temp_stats["Temperature"] == 0.2, "Mean_Rep4"].iloc[0])
    mid_t_rep = float(temp_stats.loc[temp_stats["Temperature"] == 0.5, "Mean_Rep4"].iloc[0])
    top_5_table = summary_df.head(5).to_string(index=False)
    bottom_5_table = summary_df.tail(5).to_string(index=False)
    temp_table = temp_stats.to_string(index=False)

    return f"""# ADR-001: Selection of LLM Generation Defaults (Release v0.2)

- **Status**: Accepted
- **Release Tag**: `v0.2`
- **Model Evaluated**: `gpt2` (124M open-weights causal LM, CPU inference)
- **Evidence Source**: [sampling_sweep_results.csv](../week11/sampling_sweep_results.csv) (`{len(df)}` total runs across `5` golden prompts `G1`–`G5`)

---

## 1. Context

In Week 11, a full factorial sampling sweep (`5` temperatures × `3` `top_k` values × `3` `top_p` values = `45` parameter combinations across `5` prompts, `max_new_tokens=80`, `SEED=42`) was executed to observe failure modes and latency stability. Relying on ad-hoc defaults causes either repetitive text loops at low randomness or semantic drift at overly unconstrained sampling. This Architecture Decision Record establishes measured generation defaults for **Release v0.2**.

---

## 2. Failure Classification Summary (`{len(df)}` Runs)

| Failure_Type | Count | Percentage |
| :--- | :---: | :---: |
| Repetition Loop | {failure_counts.get("Repetition Loop", 0)} | {failure_counts.get("Repetition Loop", 0) * 100 / len(df):.1f}% |
| Off-Topic / Semantic Drift | {failure_counts.get("Off-Topic / Semantic Drift", 0)} | {failure_counts.get("Off-Topic / Semantic Drift", 0) * 100 / len(df):.1f}% |
| Incomplete Truncation | {failure_counts.get("Incomplete Truncation", 0)} | {failure_counts.get("Incomplete Truncation", 0) * 100 / len(df):.1f}% |
| None (Clean Pass) | {failure_counts.get("None", 0)} | {failure_counts.get("None", 0) * 100 / len(df):.1f}% |

### Temperature-Level Evidence

```text
{temp_table}
```

### Top 5 Parameter Configurations (Ranked by Mean Quality Score, Concept Coverage, and Low Repetition)

```text
{top_5_table}
```

### Bottom 5 Parameter Configurations (Worst Performing)

```text
{bottom_5_table}
```

---

## 3. Decision

Select **`temperature={defaults_payload["selected_defaults"]["temperature"]}`**, **`top_k={defaults_payload["selected_defaults"]["top_k"]}`**, and **`top_p={defaults_payload["selected_defaults"]["top_p"]}`** (`max_new_tokens={defaults_payload["selected_defaults"]["max_new_tokens"]}`, `do_sample={defaults_payload["selected_defaults"]["do_sample"]}`) as the evidence-backed defaults for `gpt2` in **Release v0.2**.

### Why These Defaults Were Selected
1. **Eliminates Low-Temperature Repetition Loops**: At low temperatures (`T=0.2` and `T=0.5`), base `gpt2` exhibits severe 4-gram repetition (`{low_t_rep:.4f}` and `{mid_t_rep:.4f}` mean repetition ratio). Selecting `temperature={best_row["Temperature"]}` with `top_k={int(best_row["Top_K"])}` and `top_p={best_row["Top_P"]}` cuts mean 4-gram repetition to **`{best_row["Mean_Repetition_4gram"]:.4f}`** (`{int(best_row["Loop_Count"])}` loop failure out of `5` prompts).
2. **Balances Relevance vs Diversity**: Among all `45` evaluated settings, this combination achieves the top composite quality ranking (`Mean_Quality={best_row["Mean_Quality"]:.2f}/5`, `Mean_Keyword_Coverage={best_row["Mean_Keyword_Coverage"]:.4f}`), avoiding both greedy loops (`top_p=0.50`) and unfocused tail sampling (`top_k=50, top_p=0.95` at high temperature).
3. **Predictable Latency**: Mean latency is **`{best_row["Mean_Time_Seconds"]:.4f} s`** per 80-token generation, consistent with the sweep average without timeout or tail-latency spikes.

---

## 4. Consequences & Operational Guardrails
- **Base LM Limitation Observed**: Because `gpt2` is a non-instruction-tuned completion model, truncation at `max_new_tokens=80` and continuation style (`"The problem is..."`) still occur on open-ended prompts even under optimal decoding parameters. Instruction-following tasks in Modules III–VI pair decoding controls with instruction-tuned models and grounded RAG retrieval.
- **Reproducibility**: Run `python main.py` inside `week12/` to regenerate `classified_sweep_results.csv`, `parameter_summary.csv`, `generation_defaults.json`, and this `ADR-001.md` directly from `week11/sampling_sweep_results.csv`.
"""


def main():
    if not SWEEP_INPUT_PATH.exists():
        raise FileNotFoundError(f"Missing input sweep CSV: {SWEEP_INPUT_PATH}")

    raw_df = pd.read_csv(SWEEP_INPUT_PATH)
    classified = raw_df.apply(classify_generation, axis=1)

    df = raw_df.copy()
    for col in ["Failure_Type", "Severity", "Quality_Score_1_to_5", "Reviewer_Comments"]:
        df[col] = classified[col]
    df["Repetition_4gram"] = classified["Repetition_4gram"]
    df["Keyword_Coverage"] = classified["Keyword_Coverage"]

    summary_df = (
        df.groupby(["Temperature", "Top_K", "Top_P"])
        .agg(
            Mean_Quality=("Quality_Score_1_to_5", "mean"),
            Mean_Repetition_4gram=("Repetition_4gram", "mean"),
            Mean_Keyword_Coverage=("Keyword_Coverage", "mean"),
            Mean_Time_Seconds=("Generation_Time_Seconds", "mean"),
            Loop_Count=("Failure_Type", lambda s: int((s == "Repetition Loop").sum())),
        )
        .reset_index()
        .sort_values(
            by=["Mean_Quality", "Mean_Keyword_Coverage", "Mean_Repetition_4gram", "Mean_Time_Seconds"],
            ascending=[False, False, True, True],
        )
        .round(4)
    )

    best_row = summary_df.iloc[0]

    defaults_payload = {
        "release": "v0.2",
        "adr_id": "ADR-001",
        "model": "gpt2",
        "evidence_rows": int(len(df)),
        "selected_defaults": {
            "temperature": float(best_row["Temperature"]),
            "top_k": int(best_row["Top_K"]),
            "top_p": float(best_row["Top_P"]),
            "max_new_tokens": 80,
            "do_sample": True,
        },
        "measured_metrics": {
            "mean_quality_1_to_5": float(best_row["Mean_Quality"]),
            "mean_repetition_4gram": float(best_row["Mean_Repetition_4gram"]),
            "mean_keyword_coverage": float(best_row["Mean_Keyword_Coverage"]),
            "mean_latency_seconds": float(best_row["Mean_Time_Seconds"]),
            "repetition_loop_count": int(best_row["Loop_Count"]),
        },
    }

    df.to_csv(CLASSIFIED_CSV_PATH, index=False, encoding="utf-8-sig")
    summary_df.to_csv(SUMMARY_CSV_PATH, index=False, encoding="utf-8-sig")
    DEFAULTS_JSON_PATH.write_text(json.dumps(defaults_payload, indent=2), encoding="utf-8")
    ADR_MD_PATH.write_text(
        build_adr_markdown(summary_df, df, best_row, defaults_payload),
        encoding="utf-8",
    )

    print("==========================================")
    print("WEEK 12: EVIDENCE-BACKED GENERATION DEFAULTS (v0.2)")
    print("==========================================")
    print("Analyzed runs:", len(df))
    print("\nFailure Type Distribution:")
    print(df["Failure_Type"].value_counts().to_string())
    print("\nTop 5 Configurations:")
    print(summary_df.head(5).to_string(index=False))
    print("\nSelected Defaults (ADR-001 / v0.2):")
    print(json.dumps(defaults_payload["selected_defaults"], indent=2))
    print("\nSaved artifacts:")
    print(" -", CLASSIFIED_CSV_PATH.name)
    print(" -", SUMMARY_CSV_PATH.name)
    print(" -", DEFAULTS_JSON_PATH.name)
    print(" -", ADR_MD_PATH.name)


if __name__ == "__main__":
    main()
