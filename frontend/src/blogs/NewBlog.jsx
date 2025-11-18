import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchAPI } from "../api.mjs";
import { useAuthenticate } from "../authentication/useAuthenticate.jsx";

export default function NewBlog() {
  const { user } = useAuthenticate();
  const navigate = useNavigate();

  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState(null);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage("");

    if (!subject.trim() || !content.trim()) {
      setError("Both subject and content are required.");
      return;
    }

    const authKey = localStorage.getItem("auth-key");
    if (!authKey) {
      setError("You must be logged in to create a post.");
      return;
    }

    try {
      const result = await fetchAPI("POST", "/posts", { subject, content }, authKey);

      if (result.status === 201) {
        setMessage("✅ Post created successfully!");
        setSubject("");
        setContent("");

        setTimeout(() => navigate("/my-blog"), 1500);
      } else {
        setError(
          `Failed to create post (${result.status}): ${
            result.body?.message || "unknown"
          }`
        );
      }
    } catch (err) {
      console.error("[NewBlog] Fetch failed:", err);
      setError("Error creating post. Check console for details.");
    }
  };

  return (
    <main className="max-w-[430px] mx-auto p-4">
      <h1 className="text-center mb-6 text-xl font-bold">New Blog Post</h1>

      {/* Success Message */}
      {message && (
        <p className="text-center text-green-600 mb-4 font-semibold">
          {message}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white shadow p-5 rounded-xl border border-black/10"
      >
        {/* Subject */}
        <div className="mb-4">
          <label className="block font-semibold mb-1">Subject</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="input input-bordered w-full"
            placeholder="Enter blog title..."
          />
        </div>

        {/* Content */}
        <div className="mb-4">
          <label className="block font-semibold mb-1">Content</label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={6}
            className="textarea textarea-bordered w-full"
            placeholder="Write your post here..."
          />
        </div>

        {/* Error Message */}
        {error && (
          <p className="text-red-600 text-center mb-4 font-medium">{error}</p>
        )}

        {/* Submit Button */}
        <div className="text-center">
          <button type="submit" className="btn btn-primary w-full">
            Create Post
          </button>
        </div>
      </form>
    </main>
  );
}
