import { createContext, useContext, useState, useCallback, useEffect } from "react"
import { fetchAPI } from "../api.mjs"

export const AuthenticationContext = createContext(null)

export function AuthenticationProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState("resuming") // resuming | loading | loaded | authenticating | invalid | error

  // Fetch user from API with auth key
  const fetchUser = useCallback(async (authKey) => {
    if (!authKey) return
    setStatus("loading")
    try {
      const res = await fetchAPI("GET", "/users/self", null, authKey)
      if (res.status === 200 && res.body) {
        setUser(res.body)
        setStatus("loaded")
      } else {
        localStorage.removeItem("auth-key")
        setUser(null)
        setStatus("invalid")
      }
    } catch (err) {
      console.error("[Auth] fetchUser error:", err)
      localStorage.removeItem("auth-key")
      setUser(null)
      setStatus("error")
    }
  }, [])

  // Resume session on mount
  useEffect(() => {
    const authKey = localStorage.getItem("auth-key")
    if (authKey) {
      fetchUser(authKey)
    } else {
      setStatus(null)
    }
  }, [fetchUser])

  // Login
  const login = useCallback(
    async (email, password) => {
      setStatus("authenticating")
      try {
        const res = await fetchAPI("POST", "/authenticate", { email, password })
        if (res.status === 200 && res.body?.key) {
          const authKey = res.body.key
          localStorage.setItem("auth-key", authKey)
          await fetchUser(authKey)
        } else {
          setStatus(res.body?.message || "Login failed")
        }
      } catch (err) {
        console.error("[Auth] login error:", err)
        setStatus("Login error")
      }
    },
    [fetchUser]
  )

  // Logout
  const logout = useCallback(async () => {
    const authKey = user?.authenticationKey || localStorage.getItem("auth-key")
    if (authKey) {
      try {
        await fetchAPI("DELETE", "/authenticate", null, authKey)
      } catch (err) {
        console.warn("[Auth] Logout failed, clearing anyway", err)
      }
    }
    localStorage.removeItem("auth-key")
    setUser(null)
    setStatus(null)
  }, [user])

  return (
    <AuthenticationContext.Provider value={{ user, status, login, logout, fetchUser }}>
      {children}
    </AuthenticationContext.Provider>
  )
}

// Custom hook
export function useAuthenticate() {
  const context = useContext(AuthenticationContext)
  if (!context) throw new Error("useAuthenticate must be used within AuthenticationProvider")
  return context
}
