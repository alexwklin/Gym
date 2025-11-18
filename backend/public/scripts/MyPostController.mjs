// MyPostController.mjs

document.addEventListener("DOMContentLoaded", () => {
  // -----------------------------
  // Search & highlight
  // -----------------------------
  const searchInput = document.getElementById("searchBox");
  const postContainers = document.querySelectorAll("#postsSection .card-container");

  /**
   * Escapes special characters in a string to safely use it inside a regular expression.
   *
   * @param {string} string - The input string to escape.
   * @return {string} The escaped string safe for use in RegExp.
   */
  function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  /**
   * Resets any highlighted text inside a given post container,
   * restoring the original plain text content for subject, content, and author fields.
   *
   * @param {HTMLElement} container - The post container whose highlights will be reset.
   */
  function resetHighlight(container) {
    const subject = container.querySelector(".post-subject");
    const content = container.querySelector(".post-content");
    const author = container.querySelector(".post-author");

    subject.innerHTML = subject.textContent;
    content.innerHTML = content.textContent;
    author.innerHTML = author.textContent;
  }

  /**
   * Highlights all occurrences of the search query inside the given post container.
   * Matches are wrapped in `<mark>` tags for visual highlighting.
   *
   * @param {HTMLElement} container - The post container to apply highlighting to.
   * @param {string} query - The search query to highlight.
   */
  function highlightText(container, query) {
    const regex = new RegExp(`(${escapeRegExp(query)})`, "gi");

    const subject = container.querySelector(".post-subject");
    const content = container.querySelector(".post-content");
    const author = container.querySelector(".post-author");

    subject.innerHTML = subject.textContent.replace(regex, "<mark>$1</mark>");
    content.innerHTML = content.textContent.replace(regex, "<mark>$1</mark>");
    author.innerHTML = author.textContent.replace(regex, "<mark>$1</mark>");
  }

  if (searchInput) {
     /**
     * Handles real-time search filtering of posts.
     * Displays only posts that contain the query and highlights matching text.
     */
    searchInput.addEventListener("input", () => {
      const query = searchInput.value.trim().toLowerCase();

      postContainers.forEach((container) => {
        const searchableText = container.getAttribute("data-search");

        if (searchableText.includes(query)) {
          container.style.display = "";

          if (query === "") {
            resetHighlight(container);
          } else {
            highlightText(container, query);
          }
        } else {
          container.style.display = "none";
        }
      });
    });
  }

  // -----------------------------
  // Clear button
  // -----------------------------
  const clearBtn = document.getElementById("clearPostBtn");
  if (clearBtn) {
    /**
     * Clears the subject and content input fields when the "Clear" button is clicked.
     */
    clearBtn.addEventListener("click", () => {
      document.getElementById("subject").value = "";
      document.getElementById("content").value = "";
    });
  }

  // -----------------------------
  // Delete modal logic
  // -----------------------------
  const modal = document.getElementById("deleteModal");
  const confirmBtn = document.getElementById("confirmDelete");
  const cancelBtn = document.getElementById("cancelDelete");
  let formToSubmit = null;

  if (modal && confirmBtn && cancelBtn) {
    /**
     * Attaches click event listeners to all delete buttons within `.delete-form`.
     * Displays the confirmation modal instead of directly submitting the form.
     */
    document.querySelectorAll(".delete-form .danger-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault(); // stop form submission
        formToSubmit = btn.closest("form");
        modal.style.display = "flex"; // show modal
      });
    });

    /**
     * Confirms the delete action and submits the form associated with the delete button.
     */
    confirmBtn.addEventListener("click", () => {
      if (formToSubmit) {
        modal.style.display = "none";
        formToSubmit.submit();
      }
    });

    /**
     * Cancels the delete action and closes the modal without submitting the form.
     */
    cancelBtn.addEventListener("click", () => {
      modal.style.display = "none";
      formToSubmit = null;
    });

    /**
     * Closes the modal when the user clicks outside of the modal area.
     *
     * @param {MouseEvent} event - The window click event.
     */
    window.addEventListener("click", (event) => {
      if (event.target === modal) {
        modal.style.display = "none";
        formToSubmit = null;
      }
    });
  }
});
