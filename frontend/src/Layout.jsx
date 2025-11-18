import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { TbLogout } from "react-icons/tb";
import { FaCalendarAlt, FaClipboardList, FaUserCircle, FaBlog, FaBars } from "react-icons/fa";
import { useAuthenticate } from "./authentication/useAuthenticate";
import { useState, useEffect } from "react";

function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, status } = useAuthenticate();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (path) => location.pathname.startsWith(path);

  // ✅ Auto redirect if unauthenticated (except login)
  useEffect(() => {
    if (status === "unauthenticated" && location.pathname !== "/") {
      navigate("/", { replace: true });
    }
  }, [status, location, navigate]);

  // ✅ Menus
  const loggedInMenu = [
    user?.role === "trainer"
      ? { label: "Trainer Sessions", path: "/trainer-sessions", icon: <FaCalendarAlt /> }
      : { label: "Sessions", path: "/session", icon: <FaCalendarAlt /> },
    { label: "Bookings", path: "/my-bookings", icon: <FaClipboardList /> },
    { label: "Profile", path: "/profile", icon: <FaUserCircle /> },
    { label: "Microblog", path: "/microblog", icon: <FaBlog /> },
  ];

  const loggedOutMenu = [
    { label: "Microblog", path: "/microblog", icon: <FaBlog /> },
    { label: "Login", path: "/", icon: <FaUserCircle /> },
  ];

  // Filter out "Bookings" if user is a trainer
  const bottomMenu = (user ? loggedInMenu : loggedOutMenu).filter(item => {
    if (user?.role === "trainer" && item.label === "Bookings") return false;
    return true;
  });

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate("/", { replace: true });
  };

  return (
    <main className="max-w-[430px] min-h-screen mx-auto relative bg-gray-300 pb-20">
      {/* 🔹 Header */}
      <header className="navbar justify-between bg-red-700 shadow-sm px-4 sticky top-0 z-50">
        <button
          className="btn btn-ghost text-xl"
          onClick={() => setMenuOpen(!menuOpen)}
          title="Menu"
        >
          <FaBars />
        </button>

        <div className="absolute left-1/2 transform -translate-x-1/2 text-white text-2xl font-bold">
          High St Gym
        </div>

        {location.pathname !== "/" && (
          <div className="flex items-center gap-2">
            {status === "authenticating" && (
              <span className="loading loading-spinner loading-sm text-primary"></span>
            )}

            {user && (
              <div className="flex flex-col items-end text-right text-sm text-white">
                <div className="font-semibold">{user.firstName}</div>
                <div className="text-xs">{user.role}</div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* 🔹 Burger Menu Dropdown */}
      {menuOpen && (
        <div className="absolute top-[64px] left-0 right-0 bg-base-200 border-b shadow-md flex flex-col px-4 py-2 z-10">
          {bottomMenu.map((item) => (
            <button
              key={item.path}
              onClick={() => {
                navigate(item.path);
                setMenuOpen(false);
              }}
              className={`flex items-center gap-2 p-2 w-full text-left transition rounded ${
                isActive(item.path) ? "bg-primary text-white" : "hover:bg-base-300"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          {user && (
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 p-2 w-full text-left hover:bg-base-300 transition rounded mt-1"
            >
              <TbLogout />
              <span>Logout</span>
            </button>
          )}

           {/* ✅ Add Privacy Policy link below Logout */}
    <button
      onClick={() => {       
        setMenuOpen(false);
      }}
      className="flex items-center gap-2 p-2 w-full text-left hover:bg-base-300 transition rounded mt-1 text-sm"
    >
      <span>Privacy Policy</span>
    </button>
        </div>
      )}

      {/* 🔹 Main Content */}
      <Outlet />

      {/* 🔹 Bottom Dock */}
      <nav className="dock max-w-[430px] mx-auto bg-red-700">
        {bottomMenu.map((item) => (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className={`flex flex-col items-center text-sm transition
      ${isActive(item.path) ? "text-primary" : "text-white"}
      active:text-black
      focus:text-black
      hover:text-gray-300
    `}
          >
            <div className="text-xl">{item.icon}</div>
            <span>{item.label}</span>
          </button>
        ))}

        {user && (
          <button
            onClick={handleLogout}
            className="flex flex-col items-center text-sm text-white transition"
          >
            <div className="text-xl">
              <TbLogout />
            </div>
            <span>Logout</span>
          </button>
        )}
      </nav>
    </main>
  );
}

export default Layout;
