import Chat from "../../components/Chat/Chat";
import ChatListContainer from "../../components/ChatList/ChatList";
import UnselectedChat from "../../components/UnselectedChat/UnselectedChat";
import { useQueryClient, useSuspenseQuery, type UseSuspenseQueryResult } from "@tanstack/react-query";
import { chatQueryOptions } from "../../query-options";
import { useContext, useEffect } from "react";
import { SelectedChatContext, type DmUsers } from "../../utils";
import type { Status } from "@packages/utils";
import { socket } from "../../socket";

const Conversations = () => {
  const queryClient = useQueryClient();

  const {data: dmUsers}: UseSuspenseQueryResult<DmUsers, Error> = useSuspenseQuery(chatQueryOptions("user") as any);

  const {selectedChat} = useContext(SelectedChatContext);

  const kind = "user";

  useEffect(() => {
    dmUsers.forEach(({user}, i) => {
      socket.on(`status:${user.name}`, (status: Status) => {
        return queryClient.setQueryData(
          chatQueryOptions("user").queryKey as any, 
          (prevUsers: any) => {
            if (!prevUsers || prevUsers.length === 0) return;

            const newUsers = [...prevUsers];

            const newUser = {...prevUsers[i]};

            newUsers[i] = newUser;

            newUser.status = status;

            return newUsers;
          }
        )
      })
    })

    return () => {
      dmUsers.forEach(({user}) => socket.off(`status:${user.name}`));
    }
  }, [dmUsers])

  return (
    <>
      <ChatListContainer kind={kind}/>
      {selectedChat && selectedChat.kind === "user" ? 
        <Chat 
          key={`${kind}-${selectedChat.chat.user.name}`}
        /> : <UnselectedChat kind={kind}/>}
    </>
  )
}

export default Conversations