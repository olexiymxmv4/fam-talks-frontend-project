import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="thread-body">
      <h1>Page not found</h1>
      <p>
        This page does not exist. <Link to="/">Back to threads</Link>
      </p>
    </div>
  );
}
