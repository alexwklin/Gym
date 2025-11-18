import { UserModel } from "../models/UserModel.mjs";

const key = "abc5e763-3536-4b52-bb99-ef9d58b8ef00";
UserModel.getByAuthenticationKey(key)
  .then(user => console.log("✅ Found user:", user))
  .catch(err => console.error("❌ Error:", err));
