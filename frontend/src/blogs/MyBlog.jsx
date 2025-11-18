import { useEffect, useState } from "react";
import { fetchAPI } from "../api.mjs";
import { useAuthenticate } from "../authentication/useAuthenticate.jsx";

export default function MyBlog() {
  const { user, status } = useAuthenticate();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [message, setMessage] = useState("");

  // 🎨 5 pastel colors (same as BlogList)
  const colors = ["#fde68a", "#a7f3d0", "#bfdbfe", "#fbcfe8", "#ddd6fe"];

  useEffect(() => {
    async function loadMyPosts() {
      const authKey = localStorage.getItem("auth-key");
      if (!authKey) {
        setError("You must be logged in to view your posts.");
        setLoading(false);
        return;
      }

      try {
        const result = await fetchAPI("GET", "/posts/self", null, authKey);
        if (result.status === 200 && Array.isArray(result.body)) {
          setPosts(result.body);
        } else {
          setError(
            result.body?.message ||
              `Failed to load posts (HTTP ${result.status})`
          );
        }
      } catch (err) {
        setError("Failed to load your posts.");
      } finally {
        setLoading(false);
      }
    }

    if (status === "loaded") loadMyPosts();
  }, [status]);

  const handleDelete = async (id) => {
    const authKey = localStorage.getItem("auth-key");
    if (!authKey) {
      setError("You must be logged in to delete posts.");
      return;
    }

    try {
      const res = await fetchAPI("DELETE", `/posts/${id}`, null, authKey);
      if (res.status === 200) {
        setPosts(posts.filter((p) => p.id !== id));
        setMessage("✅ Post deleted successfully.");
        setConfirmDeleteId(null);
        setTimeout(() => setMessage(""), 3000);
      } else {
        setMessage(res.body?.message || "❌ Failed to delete post.");
      }
    } catch {
      setMessage("❌ Error deleting post.");
    }
  };

  if (loading) return <p className="text-center">Loading your posts...</p>;
  if (error) return <p className="text-red-600 text-center">{error}</p>;

  return (
    <main className="max-w-[430px] mx-auto p-4">
      <h1 className="text-center mb-6 text-xl font-bold">My Blog Posts</h1>

      {/* ✅ Status message */}
      {message && (
        <p
          className={`text-center mb-4 font-semibold ${
            message.startsWith("✅") ? "text-green-600" : "text-red-600"
          }`}
        >
          {message}
        </p>
      )}

      {/* No posts */}
      {posts.length === 0 ? (
        <p className="text-center">You have not posted anything yet.</p>
      ) : (
        posts.map((p, index) => {
          const bgColor = colors[index % colors.length];

          return (
            <div
              key={p.id}
              className="rounded-xl p-4 mb-4 text-center shadow-md border border-black/20
                         transition-all duration-200 hover:shadow-lg hover:scale-[1.01]"
              style={{ backgroundColor: bgColor, color: "#333" }}
            >
              <h2 className="font-semibold text-lg">{p.subject}</h2>
              <p className="mt-1">{p.content}</p>

              <small className="block mt-2 opacity-80 text-sm">
                Date: {new Date(p.created).toLocaleString()}
              </small>

              {/* Delete Confirmation */}
              {confirmDeleteId === p.id ? (
                <div className="mt-4 p-3 rounded-lg bg-red-100 border border-red-300">
                  <span className="block">Are you sure you want to delete?</span>

                  <div className="mt-3 flex justify-center gap-4">
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="btn btn-error btn-sm text-white"
                    >
                      Yes
                    </button>

                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="btn btn-neutral btn-sm"
                    >
                      No
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDeleteId(p.id)}
                  className="btn btn-error mt-4 text-white btn-sm"
                >
                  Delete
                </button>
              )}
            </div>
          );
        })
      )}
    </main>
  );
}
