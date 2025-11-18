import bcrypt from "bcryptjs"

const password = "Pass123!"  // replace with what you're typing
const hash = "$2a$10$btR1SydHg0YvylQCdBPPfeSJ03WYFirfyLFDq.YnIJAV5kF6cgGeW"

const match = await bcrypt.compare(password, hash)
console.log("Match?", match)
