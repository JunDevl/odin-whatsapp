import { useSuspenseQuery } from "@tanstack/react-query";
import { loggedUserQueryOptions } from "../../query-options";
import { Navigate } from "react-router";

const RootRoute = () => {
  const {data: user} = useSuspenseQuery(loggedUserQueryOptions);

  return (
    <Navigate to={user ? `/chat/dms` : `/auth`} replace/>
  )
}

export default RootRoute