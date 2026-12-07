import PopulationWidget from "../components/PopulationWidget.jsx";
import WeatherWidget from "../components/WeatherWidget.jsx";

export default function LiveDataPage() {
  return (
    <>
      <div className="livedata-heading">
        <h1>Live data</h1>
        <p>Explore the latest global population estimate and current weather.</p>
      </div>
      <div className="data-grid">
        <PopulationWidget />
        <WeatherWidget />
      </div>
    </>
  );
}
