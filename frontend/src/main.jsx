import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom' // ✅ use 'react-router-dom' not 'react-router'
import './index.css'

import Layout from './Layout.jsx'
import LoginView from './authentication/LoginView.jsx'
import SignUp from './authentication/SignUp.jsx'
import { AuthenticationProvider } from './authentication/useAuthenticate.jsx'
import SessionListView from './sessions/SessionListView.jsx'
import SessionBookingSummary from './sessions/SessionBookingSummary.jsx'
import TrainerSession from './sessions/TrainerSession.jsx';
import MyBookings from './sessions/MyBookings.jsx'
import BlogList from './blogs/BlogList.jsx';
import MyBlog from "./blogs/MyBlog.jsx";
import NewBlog from "./blogs/NewBlog.jsx";
import UserProfile from "./users/UserProfile.jsx" 

const router = createBrowserRouter([
  {
    Component: Layout,
    children: [
      {
        index: true,
        Component: LoginView, // ✅ Home page
      },
      {
        path: '/signup',
        Component: SignUp, 
      },
      {
        path: '/profile',
        Component: UserProfile, 
      },
      {
        path: '/session',
        Component: SessionListView, // ✅ After login
      },
      {
        path: '/trainer-sessions', // ✅ Trainer-specific sessions
        Component: TrainerSession,
      },
      {
        path: '/session-booking-summary/:sessionId',
        Component: SessionBookingSummary, // ✅ After booking
      },
      {
        path: '/my-bookings', // ✅ Add MyBookings route
        Component: MyBookings,
      },
      {
        path: '/microblog',        // ✅ Guest-accessible blog route
        Component: BlogList,
      },
      {
        path: '/my-blog',        
        Component: MyBlog,
      },
      {
        path: '/new-blog',        
        Component: NewBlog,
      },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthenticationProvider>
      <RouterProvider router={router} />
    </AuthenticationProvider>
  </StrictMode>
)
