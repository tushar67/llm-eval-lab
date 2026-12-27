# LLM Evaluation Lab

**[Try the live Gradio demo on Hugging Face](https://huggingface.co/spaces/Tushar14/llm-evaluation-lab)** — interactive paired scoring and optional ZeroGPU bootstrap uncertainty. The demo uses explicitly synthetic sample data; it does not call or train an LLM.

A synthetic case study in paired LLM evaluation for pandas tasks. Explore model pass rates and prompt-level differences, then inspect an SFT demonstration and an RLHF preference record derived from a join regression.

## Run locally

Serve this directory with `python3 -m http.server 8000` and open [the dashboard](http://localhost:8000). The page loads the bundled CSV over HTTP.

For the reproducible analysis, install `requirements.txt` in a Python environment and run `python analyze.py`. Pass a path to analyze a different CSV with the same four columns. The pandas script audits repeated and conflicting scores and stops before scoring until repeated attempts are resolved.

## Sample result

Five prompts have results from both models. The baseline passes three and the candidate passes four. The candidate improves on p01 and p02 and regresses on p03. The join pass rate remains 50% because the models pass different join tasks. Prompt p06 contributes to coverage reporting and is excluded from paired pass rates.

The sample measurements and training records are synthetic. Five paired prompts are insufficient to establish a production improvement.
