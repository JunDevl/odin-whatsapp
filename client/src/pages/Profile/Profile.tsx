import "./profile.css";

import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { editUserData, logoutUser } from "../../actions";
import { useNavigate } from "react-router";
import { useRef, useState } from "react";
import { handleError, PromiseError } from "@packages/utils";
import { loggedUserQueryOptions } from "../../query-options";
import Spinner from "../../components/Spinner/Spinner";

const Profile = () => {
  const queryClient = useQueryClient();

  const { data: user } = useSuspenseQuery(loggedUserQueryOptions)

  if (!user) throw new Error("Current logged in user hans't been queried.");

  const navigate = useNavigate();

  const form = useRef<HTMLFormElement>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editState, setEditState] = useState<null | "pending" | "error" | "success">(null);
  const [isLoading, setIsLoading] = useState(false);

  return (
    <div id="profile" className="flex items-start justify-center flex-1 py-10">
      <form 
        className="flex flex-col p-10 bg-dark-500 rounded-2xl" 
        ref={form}
        onSubmit={async e => {
          e.preventDefault();

          setEditState("pending");

          const rawData = new FormData(form.current!);
          const newData = new FormData();

          for (const [key, value] of rawData.entries()) {
            if (user[key as keyof typeof user] === value || value === "") continue;

            newData.set(key, value);
          }

          if (Array.from(newData.values()).length === 1) return;
            
          const updated = await handleError(editUserData(newData));

          if (updated instanceof PromiseError) return setEditState("error");

          setEditState("success");
        }}
      >
        <table className="border-separate border-spacing-2">
          <tbody className="[&>tr>td:first-child]:text-right [&>tr>td:last-child]:text-left">
            <tr id="user-name">
              <td>Name:</td>
              <td>
                {isEditing ? 
                  <input 
                    className="input" 
                    type="text" 
                    defaultValue={user!.name} 
                    name="name"
                  /> : 
                  user!.name}
              </td>
            </tr>
            <tr id="profile-name">
              <td>Profile Name:</td>
              <td>
                {isEditing ? 
                  <input 
                    className="input" 
                    type="text" 
                    defaultValue={user!.profile_name} 
                    name="profile_name"
                  /> : 
                  user!.profile_name
                }
              </td>
            </tr>
            <tr id="email">
              <td>E-mail:</td>
              <td>
                {isEditing ? 
                  <input 
                    className="input" 
                    type="email" 
                    defaultValue={user!.email} 
                    name="email"
                  /> : 
                  user!.email
                }
              </td>
            </tr>
              {isEditing && 
                <tr id="confirm-password">
                  <td>Previous password:</td>
                  <td>
                    <input 
                      className="input" 
                      type="password" 
                      required 
                      name="previous_password"
                    />
                  </td>
                </tr>
              }
            <tr id="password">
              <td>{isEditing ? "New password:" : "Password:"}</td>
              <td>
                {isEditing ? 
                  <input 
                    className="input" 
                    type="password" 
                    name="password"
                  /> : 
                  "***********"
                }
              </td>
            </tr>
          </tbody>
        </table>
        <div className="flex justify-center gap-5">
          <button 
            className="button bg-primary-400 hover:bg-primary-500 active:bg-primary-100"
            onClick={() => setIsEditing(!isEditing)}
            type="button"
          >
            {isEditing ? "Cancel" : "Edit"}
          </button>
          <button 
            id="log-out" 
            onClick={async () => {
              if (isEditing) return;

              setIsLoading(true);

              const logout = await handleError(logoutUser());

              if (logout instanceof PromiseError) {
                setIsLoading(false);
                throw new Error(logout.error);
              }

              queryClient.setQueryData(loggedUserQueryOptions.queryKey, null);

              setIsLoading(false);

              return await navigate("/auth");
            }}
            className="button bg-dark-400 hover:bg-dark-300 active:bg-dark-500"
            type={isEditing ? "submit" : "button"}
          >
            {isEditing ? "Submit" : isLoading ? 
              <Spinner className="size-4"/>
            : "Log-out"}
          </button>
        </div>
        <div className="edit_state">
          {editState && editState}
        </div>
        <button>test</button>
      </form>
    </div>
  )
}

export default Profile