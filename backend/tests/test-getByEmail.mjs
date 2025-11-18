import { UserModel } from "../models/UserModel.mjs"

const email = "new@test.com" // Search this user 

UserModel.getByEmail(email)
  .then(user => {
    console.log("User found:", user)
  })
  .catch(error => {
    console.error("Error:", error)
  })
