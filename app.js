const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });

function readSample(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== "prompt_id,category,model,passed") throw new Error("Unexpected CSV header");
  const prompts = new Map();

  for (const line of lines) {
    const [id, category, model, passed] = line.split(",");
    if (!id || !category || !["baseline", "candidate"].includes(model) || !["0", "1"].includes(passed)) {
      throw new Error("Invalid sample row");
    }
    const prompt = prompts.get(id) ?? { id, category, scores: new Map() };
    if (prompt.category !== category || prompt.scores.has(model)) throw new Error("Invalid prompt grouping");
    prompt.scores.set(model, Number(passed));
    prompts.set(id, prompt);
  }

  return [...prompts.values()].map(({ id, category, scores }) => {
    const baseline = scores.get("baseline");
    const candidate = scores.get("candidate");
    let outcome = "Same";
    if (scores.size < 2) outcome = "Unmatched";
    else if (candidate > baseline) outcome = "Improvement";
    else if (candidate < baseline) outcome = "Regression";
    return { id, category, baseline, candidate, outcome };
  });
}

function renderRows(target, rows) {
  target.replaceChildren();
  for (const values of rows) {
    const row = target.insertRow();
    for (const value of values) {
      const cell = row.insertCell();
      cell.textContent = value;
      if (["Improvement", "Pass"].includes(value)) cell.className = "good";
      if (["Regression", "Fail"].includes(value)) cell.className = "bad";
    }
  }
}

function sum(rows, model) {
  return rows.reduce((total, row) => total + row[model], 0);
}

function showScore(score) {
  return ["Fail", "Pass"][score] ?? "Missing";
}

function render(prompts) {
  const paired = prompts.filter(row => row.outcome !== "Unmatched");
  if (!paired.length) throw new Error("No shared prompts");
  const baseline = sum(paired, "baseline");
  const candidate = sum(paired, "candidate");
  const delta = Number((100 * (candidate - baseline) / paired.length).toFixed(1));
  const improvementCount = paired.filter(row => row.outcome === "Improvement").length;
  const regressionCount = paired.filter(row => row.outcome === "Regression").length;
  const setText = (id, value) => { document.getElementById(id).textContent = value; };

  setText("coverage", `${paired.length} shared · ${prompts.length - paired.length} unmatched`);
  setText("baseline-rate", percent.format(baseline / paired.length));
  setText("candidate-rate", percent.format(candidate / paired.length));
  setText("baseline-count", `${baseline} of ${paired.length} shared prompts passed`);
  setText("candidate-count", `${candidate} of ${paired.length} shared prompts passed`);
  setText("delta", `${delta > 0 ? "+" : ""}${delta} pp`);
  setText("changes", `${improvementCount} improved · ${regressionCount} regressed`);

  const groups = new Map();
  for (const row of paired) {
    if (!groups.has(row.category)) groups.set(row.category, []);
    groups.get(row.category).push(row);
  }
  renderRows(document.getElementById("categories"), [...groups.entries()].sort().map(([category, rows]) => [
    category.replaceAll("_", " "), rows.length, percent.format(sum(rows, "baseline") / rows.length),
    percent.format(sum(rows, "candidate") / rows.length)
  ]));

  const filter = document.getElementById("filter");
  const updateRows = () => {
    const visible = prompts.filter(row => filter.value === "all" || row.outcome === filter.value);
    renderRows(document.getElementById("rows"), visible.map(row => [
      row.id, row.category.replaceAll("_", " "), showScore(row.baseline), showScore(row.candidate), row.outcome
    ]));
  };
  filter.addEventListener("change", updateRows);
  updateRows();
}

try {
  const response = await fetch(new URL("sample.csv", import.meta.url));
  if (!response.ok) throw new Error("Sample request failed");
  render(readSample(await response.text()));
} catch (error) {
  document.getElementById("coverage").textContent = "Could not load the sample. Open this page through a web server.";
  console.error(error);
}
