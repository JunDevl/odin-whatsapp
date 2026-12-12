import type { RouteObject } from "react-router";
import App from "./App";
import PageNotFound from "./pages/PageNotFound/PageNotFound";
import Conversations from "./pages/Conversations/Conversations";
import Groups from "./pages/Groups/Groups";
import Profile from "./pages/Profile/Profile";
import Auth from "./pages/Auth/Auth";

import { ErrorBoundary } from "react-error-boundary";
import RootRoute from "./pages/RootRoute/RootRoute";

const routes: RouteObject[] = [
  {
    index: true,
    element: <RootRoute/>
  },
  {
    path: "/auth",
    element: <Auth/>
  },
  {
    path: "/chat",
    element: <App/>,
    children: [
      {
        path: "dms",
        element: <Conversations/>
      },
      {
        path: "groups",
        element: <Groups/>
      },
      {
        path: "groups/join/:groupID",
        element: <Groups/>
      },
      {
        path: "profile",
        element: <ErrorBoundary fallback={<p>error</p>}>
          <Profile/>
        </ErrorBoundary>
      }
    ]
  },
  {
    path: "*",
    element: <PageNotFound/>
  }
]

export default routes;