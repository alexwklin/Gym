// tests/hash-generator.mjs
import bcrypt from "bcryptjs"

const password = "trainerpass" // Or your actual intended password
const hash = await bcrypt.hash(password, 10)
console.log("New hash:", hash)
