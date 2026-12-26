import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { createUser, loginUser } from "../../actions";
import { handleError, PromiseError } from "@packages/utils";
import { Navigate, useNavigate } from "react-router";
import { loggedUserQueryOptions } from "../../query-options";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import Spinner from "../../components/Spinner/Spinner";

const Auth = () => {
  const queryClient = useQueryClient();

  const {data: user} = useSuspenseQuery(loggedUserQueryOptions);

  const form = useRef<HTMLFormElement>(null);

  const [error, setError] = useState<Record<string, any> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const navigate = useNavigate();

  const handleAuth = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    const data = new FormData(form.current!);

    setIsLoading(true);

    const response = await handleError(authMode == "login" ? loginUser(data) : createUser(data));

    if (response instanceof PromiseError) {
      // if (!("message" in response)) throw new Error(response.error);

      setIsLoading(false);
      return setError(response.error);
    }

    queryClient.fetchQuery(loggedUserQueryOptions);

    return await navigate("/chat/dms");
  }

  return (<>{user ? <Navigate to="/chat/dms" replace/> : 
    <div id="auth" className="self-center flex flex-col p-10 bg-dark-400 rounded-4xl gap-5">
      <h2>Welcome to Odin-Whatsapp!</h2>

      <h3>{`${authMode === "login" ? "Log-in" : "Sign-up"} to your account!`}</h3>

      <form 
        className="p-2 gap-2 flex flex-col"
        onSubmit={handleAuth}
        ref={form}
      >
        {authMode !== "login" && <>
          <input placeholder="Name" type="text" name="name" id="name" className="input"/>

          <input placeholder="Profile Name" type="text" name="profile_name" id="profile_name" className="input"/>
        </>}

        <input placeholder="E-mail" type="email" name="email" id="email" className="input" autoComplete="email"/>

        <input placeholder="Password" type="password" name="password" id="password" className="input"/>

        <div id="buttons" className="flex items-center justify-center col-span-2 mt-3">
          <button
            type="submit" 
            className="button flex items-center justify-center self-center bg-primary-400 active:bg-primary-100 hover:bg-primary-500 w-18 h-8"
          >
            {isLoading ? <Spinner className="size-6"/> : authMode === "login" ? "Log-in" : "Sign-up"}
          </button>
        </div>

        <p id="change-auth" className="text-center col-span-2">
          {authMode === "login" ? "Doesn't have an account? " : "Already has an account? "} 
          <a 
            className="cursor-pointer font-bold text-primary-500 hover:text-primary-600"
            onClick={() => setAuthMode(mode => mode === "login" ? "signup" : "login")}
          >
            {authMode === "login" ? "Sign-up!" : "Log-in!"}
          </a>
        </p>

        {error && <p id="error" className="flex justify-center items-center bg-semantic-error-200 text-semantic-error-500 font-bold text-md border-dashed border-2 border-semantic-error-400">
          <svg className="size-10 hover:cursor-pointer hover:bg-semantic-error-300 rounded-r-full" xmlns="http://www.w3.org/2000/svg" onClick={() => setError(null)}>
            <use href="/icons.svg#close2"/>
          </svg>
          <p className="flex flex-1 justify-center items-center">Failed: {JSON.parse(error.message).message}</p>
        </p>}
      </form>
    </div>
  }</>)
}

export default Auth