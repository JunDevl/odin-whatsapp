import { Navigate, type RouteObject } from "react-router";
import App from "./App";
import PageNotFound from "./pages/PageNotFound/PageNotFound";
import Conversations from "./pages/Conversations/Conversations";
import Groups from "./pages/Groups/Groups";
import Profile from "./pages/Profile/Profile";
import Auth from "./pages/Auth/Auth";

// import { queryClient } from "./main";
import { getLoggedUser } from "./actions";
import { ErrorBoundary } from "react-error-boundary";

const user = await getLoggedUser();

const routes: RouteObject[] = [
  {
    index: true,
    element: <Navigate to={user ? `/chat/dms` : `/auth`} replace/>
  },
  {
    path: "/auth",
    element: <>
      {user ? <Navigate to="/chat/dms" replace/> : <Auth/>}
    </>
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