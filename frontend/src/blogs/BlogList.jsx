import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchAPI } from "../api.mjs";
import { useAuthenticate } from "../authentication/useAuthenticate.jsx";

const BACKEND_STATIC = "http://localhost:8080";

export default function BlogList() {
  const { user } = useAuthenticate();
  const navigate = useNavigate();

  const [posts, setPosts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch posts
  useEffect(() => {
    async function fetchPosts() {
      try {
        const result = await fetchAPI("GET", "/posts");
        if (result.status !== 200) throw new Error(`HTTP ${result.status}`);
        setPosts(result.body);
      } catch (err) {
        console.error("Error fetching posts:", err);
        setError("Failed to load posts.");
      } finally {
        setLoading(false);
      }
    }
    fetchPosts();
  }, []);

  const escapeRegExp = (string) =>
    string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const highlightText = (text) => {
    if (!searchQuery.trim()) return text;
    const regex = new RegExp(`(${escapeRegExp(searchQuery)})`, "gi");
    return text.replace(regex, "<mark>$1</mark>");
  };

  if (loading) return <p className="text-center mt-10">Loading posts...</p>;
  if (error) return <p className="text-center text-red-500 mt-10">{error}</p>;

  const filteredPosts = posts.filter((p) =>
    `${p.subject} ${p.content} ${p.author.firstName} ${p.author.lastName}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  // 5 colours for looping backgrounds
  const colors = [
    "bg-amber-200",
    "bg-emerald-200",
    "bg-blue-200",
    "bg-pink-200",
    "bg-purple-200",
  ];

  return (
    <main className="max-w-md mx-auto p-4">
      {/* Title */}
      <section className="text-center mb-6">
        <h1 className="text-2xl font-bold text-black">Community Microblog</h1>

        {/* Auth buttons */}
        {user && (
          <div className="mt-4 flex justify-center gap-3">
            <button
              onClick={() => navigate("/my-blog")}
              className="btn btn-sm bg-white text-red-600 hover:bg-red-100"
            >
              My Blog
            </button>

            <button
              onClick={() => navigate("/new-blog")}
              className="btn btn-sm bg-white text-red-600 hover:bg-red-100"
            >
              New Blog
            </button>
          </div>
        )}
      </section>

      {/* Search Bar */}
      <section className="flex justify-center mb-6">
        <label className="input input-bordered flex items-center gap-2 w-64 bg-white text-black">
          <input
            type="text"
            placeholder="Search posts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="grow text-black"
          />
          <img
            src={`${BACKEND_STATIC}/img/search-red.png`}
            alt="Search icon"
            className="w-6 h-6"
          />
        </label>
        <button
          onClick={() => {}}
          className="btn bg-white text-gray-600 hover:bg-red-100"
        >
          Unsubscribe
        </button>
      </section>
      

      {/* Posts */}
      <section id="postsSection">
        {filteredPosts.length > 0 ? (
          filteredPosts.map((p, index) => (
            <div
              key={p.id}
              className={`
                ${colors[index % colors.length]}
                border border-black/20 rounded-lg p-4 mb-4 text-center shadow 
                transition-transform duration-200 hover:scale-[1.02] hover:shadow-lg
              `}
            >
              <h2
                className="font-bold mb-2 text-lg"
                dangerouslySetInnerHTML={{
                  __html: highlightText(p.subject),
                }}
              ></h2>

              <h3
                className="mb-2"
                dangerouslySetInnerHTML={{
                  __html: highlightText(p.content),
                }}
              ></h3>

              {/* Author */}
              <div className="mb-2 flex justify-center items-center">
                <img
                  src={`${BACKEND_STATIC}/img/LMAO.gif`}
                  alt="Author icon"
                  className="w-[30px] h-[30px] align-middle mr-1"
                />
                <span
                  dangerouslySetInnerHTML={{
                    __html: highlightText(
                      `${p.author.firstName} ${p.author.lastName}`
                    ),
                  }}
                ></span>
              </div>

              {/* Date */}
              <small className="text-gray-700">
                Date: {new Date(p.created).toLocaleString()}
              </small>
            </div>
          ))
        ) : (
          <p className="text-center text-white">No posts.</p>
        )}
      </section>
            {/* Unsubscribe (dummy button at bottom) */}
      

    </main>
  );
}
