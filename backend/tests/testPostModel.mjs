import { PostModel } from "../models/PostModel.mjs"

async function testGetAll() {
  try {
    const posts = await PostModel.getAll()
    console.log("Posts fetched:", posts)
    // Optionally, inspect the first post for expected properties
    if (posts.length > 0) {
      console.log("First post:", posts[0])
    }
  } catch (err) {
    console.error("Error fetching posts:", err)
  }
}

testGetAll()
