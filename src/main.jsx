import { createRoot } from "react-dom/client";
import PopulationWidget from "./components/PopulationWidget.jsx";
import WeatherWidget from "./components/WeatherWidget.jsx";

function App() {
  return (
    <div className="data-grid">
      <PopulationWidget />
      <WeatherWidget />
    </div>
  );
}

createRoot(document.getElementById("react-root")).render(<App />);
