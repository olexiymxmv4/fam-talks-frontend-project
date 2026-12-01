import { useEffect, useRef, useState } from "react";
import { fetchJson } from "../api.js";

const WEATHER_CODES = [
  [[0], "Clear sky"],
  [[1], "Mainly clear"],
  [[2], "Partly cloudy"],
  [[3], "Overcast"],
  [[45, 48], "Fog"],
  [[51, 53, 55, 56, 57], "Drizzle"],
  [[61, 63, 65, 66, 67], "Rain"],
  [[71, 73, 75, 77], "Snow"],
  [[80, 81, 82], "Rain showers"],
  [[85, 86], "Snow showers"],
  [[95, 96, 99], "Thunderstorm"],
];

function describeWeather(code) {
  return WEATHER_CODES.find(([codes]) => codes.includes(code))?.[1] || "Unknown conditions";
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export default function WeatherWidget() {
  const [city, setCity] = useState("");
  const [status, setStatus] = useState("idle");
  const [weather, setWeather] = useState(null);
  const [error, setError] = useState("");
  const requestInFlight = useRef(false);
  const activeController = useRef(null);

  useEffect(
    () => () => {
      activeController.current?.abort();
    },
    []
  );

  async function handleSubmit(event) {
    event.preventDefault();
    const cityName = city.trim();

    if (!cityName || requestInFlight.current) {
      return;
    }

    requestInFlight.current = true;
    const controller = new AbortController();
    activeController.current = controller;
    setStatus("loading");
    setWeather(null);
    setError("");

    try {
      const geocodingUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
      geocodingUrl.search = new URLSearchParams({
        name: cityName,
        count: "1",
        language: "en",
        format: "json",
      }).toString();

      const places = await fetchJson(geocodingUrl, { signal: controller.signal });
      const place = places?.results?.[0];
      if (!place || !isFiniteNumber(place.latitude) || !isFiniteNumber(place.longitude)) {
        throw new Error(`No location found for “${cityName}”. Check the spelling and try again.`);
      }

      const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
      weatherUrl.search = new URLSearchParams({
        latitude: String(place.latitude),
        longitude: String(place.longitude),
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
        timezone: "auto",
      }).toString();

      const forecast = await fetchJson(weatherUrl, { signal: controller.signal });
      const current = forecast?.current;
      if (
        !current ||
        !isFiniteNumber(current.temperature_2m) ||
        !isFiniteNumber(current.weather_code) ||
        typeof current.time !== "string"
      ) {
        throw new Error("The weather service returned incomplete data. Please try again.");
      }

      setWeather({
        place: [place.name, place.country].filter(Boolean).join(", "),
        temperature: current.temperature_2m,
        feelsLike: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        wind: current.wind_speed_10m,
        description: describeWeather(current.weather_code),
        time: current.time,
      });
      setStatus("success");
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(requestError.message || "Unable to load weather data.");
        setStatus("error");
      }
    } finally {
      if (activeController.current === controller) {
        activeController.current = null;
      }
      requestInFlight.current = false;
    }
  }

  return (
    <section className="data-card weather-card" aria-labelledby="weather-title">
      <div className="card-kicker">LIVE WEATHER</div>
      <h2 id="weather-title">Weather near you</h2>
      <form className="weather-form" onSubmit={handleSubmit}>
        <label htmlFor="weather-city">Enter a city</label>
        <div className="weather-form-row">
          <input
            id="weather-city"
            type="text"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="e.g. Kyiv"
            autoComplete="address-level2"
            required
            disabled={status === "loading"}
          />
          <button type="submit" disabled={status === "loading" || !city.trim()}>
            {status === "loading" ? "Loading…" : "Get weather"}
          </button>
        </div>
      </form>

      {status === "loading" && (
        <div className="loading-state" role="status">
          <span className="loader" aria-hidden="true"></span>
          Finding the city and fetching current weather…
        </div>
      )}
      {status === "error" && (
        <div className="error-state" role="alert">
          <p>{error}</p>
        </div>
      )}
      {status === "success" && weather && (
        <div className="weather-result" aria-live="polite">
          <div className="weather-location">{weather.place}</div>
          <div className="weather-temperature">{Math.round(weather.temperature)}°C</div>
          <div className="weather-description">{weather.description}</div>
          <dl className="weather-details">
            {isFiniteNumber(weather.feelsLike) && (
              <div>
                <dt>Feels like</dt>
                <dd>{Math.round(weather.feelsLike)}°C</dd>
              </div>
            )}
            {isFiniteNumber(weather.humidity) && (
              <div>
                <dt>Humidity</dt>
                <dd>{weather.humidity}%</dd>
              </div>
            )}
            {isFiniteNumber(weather.wind) && (
              <div>
                <dt>Wind</dt>
                <dd>{weather.wind} km/h</dd>
              </div>
            )}
          </dl>
          <p className="data-caption">Updated: {weather.time.replace("T", " ")}</p>
        </div>
      )}
      <p className="source-note">
        Weather data by{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
      </p>
    </section>
  );
}
