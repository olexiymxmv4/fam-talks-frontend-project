import { createRoot } from "react-dom/client";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import ThreadsPage from "./pages/ThreadsPage.jsx";
import ThreadPage from "./pages/ThreadPage.jsx";
import LiveDataPage from "./pages/LiveDataPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

function App() {
  return (
    <BrowserRouter basename="/app">
      <nav className="app-nav" aria-label="App navigation">
        <NavLink to="/" end>
          Threads
        </NavLink>
        <NavLink to="/live">Live data</NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<ThreadsPage />} />
        <Route path="/tag/:tag" element={<ThreadsPage />} />
        <Route path="/thread/:id" element={<ThreadPage />} />
        <Route path="/live" element={<LiveDataPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById("react-root")).render(<App />);
