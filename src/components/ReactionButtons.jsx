export default function ReactionButtons({ likes, dislikes, reaction, onReact }) {
  return (
    <div className="thread-actions">
      <button
        type="button"
        className={reaction === "like" ? "like-btn active" : "like-btn"}
        aria-label="Like"
        onClick={() => onReact("like")}
      ></button>
      <span className="like-count">{likes}</span>
      <button
        type="button"
        className={reaction === "dislike" ? "dislike-btn active" : "dislike-btn"}
        aria-label="Dislike"
        onClick={() => onReact("dislike")}
      ></button>
      <span className="dislike-count">{dislikes}</span>
    </div>
  );
}
