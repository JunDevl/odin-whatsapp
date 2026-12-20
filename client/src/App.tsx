import { Navigate, Outlet } from "react-router";
import Menu from "./components/Menu/Menu";
import { SelectedChatContext } from "./utils";
import type { SelectedChatID } from "./utils"
import { useEffect, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseQuery } from "@tanstack/react-query";
import { loggedUserQueryOptions } from "./query-options";

const App = () => {
  const {data: user} = useSuspenseQuery(loggedUserQueryOptions);

  const [selectedChatID, setSelectedChatID] = useState<SelectedChatID | null>(null);
  const selectedChatState = {selectedChatID, setSelectedChatID};

  useEffect(() => {
    if (!("Notification" in window) || Notification.permission !== "default") return;
    
    if (Notification.permission === "default") Notification.requestPermission();
  }, [])

  return (<>{!user ? <Navigate to="/auth" replace/> :
    <SelectedChatContext value={selectedChatState}>
      <Menu/>
      <div className="flex flex-1 gap-2 bg-dark-500 *:rounded-2xl py-1 [&>*:not(dialog)]:bg-dark-400" id="page">
        <ErrorBoundary fallback={<p>An error ocurred.</p>}>
          <Outlet/>
        </ErrorBoundary>
      </div>
    </SelectedChatContext>
  }</>)
}

export default App
