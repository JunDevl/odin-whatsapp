import { useSuspenseQuery } from "@tanstack/react-query";
import { getLoggedUser, logoutUser } from "../../actions";
import { useNavigate } from "react-router";

type Props = {}

const Profile = (props: Props) => {
  const { data: user } = useSuspenseQuery({
    queryKey: ["user"],
    queryFn: () => getLoggedUser()
  })

  const navigate = useNavigate();

  return (
    <div id="profile" className="flex flex-1 flex-col p-10 *:flex *:gap-5 [&>div>*]:flex-1 [&>div>label]:flex [&>div>label]:justify-end [&>div>p]:flex [&>div>p]:justify-start px-80">
      <div id="user-name">
        <label>Name:</label>
        <p>{user!.name}</p>
      </div>
      <div id="profile-name">
        <label>Profile Name:</label>
        <p>{user!.profile_name}</p>
      </div>
      <div id="email">
        <label>E-mail:</label>
        <p>{user!.email}</p>
      </div>
      <div id="password">
        <label>Password:</label>
        <p></p>
      </div>
      <div className="log-out self-center mt-3">
        <button 
          id="log-out" 
          onClick={async () => {
            try {const logout = await logoutUser();} catch (e: any) {throw new Error(e)};

            navigate("/auth");
          }}
          className="button bg-dark-500 hover:bg-dark-600 active:bg-dark-300"
        >
          Log-out
        </button>
      </div>
    </div>
  )
}

export default Profile