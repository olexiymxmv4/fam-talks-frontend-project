import { renderToString } from "react-dom/server";
import { AuthLink, Message } from "./components.jsx";
import { IndexPage, NotFoundPage, TagPage, ThreadPage } from "./pages.jsx";

export function escapeText(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export function renderAuth(user) {
  return renderToString(<AuthLink user={user} />);
}

export function renderMessage(props) {
  return renderToString(<Message {...props} />);
}

export function renderIndex(props) {
  return renderToString(<IndexPage {...props} />);
}

export function renderTag(props) {
  return renderToString(<TagPage {...props} />);
}

export function renderThread(props) {
  return renderToString(<ThreadPage {...props} />);
}

export function renderNotFound() {
  return renderToString(<NotFoundPage />);
}
