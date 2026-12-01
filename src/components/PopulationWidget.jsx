import { useCallback, useEffect, useRef, useState } from "react";
import { fetchJson } from "../api.js";

const POPULATION_URL =
  "https://api.worldbank.org/v2/country/WLD/indicator/SP.POP.TOTL?format=json&per_page=100";

function getLatestPopulation(payload) {
  if (!Array.isArray(payload) || !Array.isArray(payload[1])) {
    throw new Error("The population service returned an unexpected response.");
  }

  const latest = payload[1]
    .filter(
      (entry) =>
        entry &&
        Number.isFinite(entry.value) &&
        typeof entry.date === "string" &&
        /^\d{4}$/.test(entry.date)
    )
    .reduce(
      (newest, entry) =>
        !newest || Number(entry.date) > Number(newest.date) ? entry : newest,
      null
    );

  if (!latest) {
    throw new Error("No population data is currently available.");
  }

  return latest;
}

export default function PopulationWidget() {
  const [status, setStatus] = useState("loading");
  const [population, setPopulation] = useState(null);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  const loadPopulation = useCallback(async () => {
    if (inFlight.current) {
      return;
    }

    inFlight.current = true;
    setStatus("loading");
    setError("");

    try {
      const payload = await fetchJson(POPULATION_URL);
      setPopulation(getLatestPopulation(payload));
      setStatus("success");
    } catch (requestError) {
      setError(requestError.message || "Unable to load population data.");
      setStatus("error");
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    loadPopulation();
  }, [loadPopulation]);

  return (
    <section className="data-card population-card" aria-labelledby="population-title">
      <div className="card-kicker">WORLD BANK DATA</div>
      <h2 id="population-title">People on Earth</h2>
      {status === "loading" && (
        <div className="loading-state" role="status">
          <span className="loader" aria-hidden="true"></span>
          Loading the latest available estimate…
        </div>
      )}
      {status === "success" && (
        <>
          <p className="population-number">
            {new Intl.NumberFormat("en-US").format(population.value)}
          </p>
          <p className="data-caption">
            Latest reported population · {population.date}
          </p>
        </>
      )}
      {status === "error" && (
        <div className="error-state" role="alert">
          <p>{error}</p>
          <button className="secondary-button" type="button" onClick={loadPopulation}>
            Try again
          </button>
        </div>
      )}
      <p className="source-note">
        Source:{" "}
        <a
          href="https://data.worldbank.org/indicator/SP.POP.TOTL?locations=1W"
          target="_blank"
          rel="noreferrer"
        >
          World Bank
        </a>
      </p>
    </section>
  );
}
