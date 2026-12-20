import Chat from "../../components/Chat/Chat";
import ChatList from "../../components/ChatList/ChatList";
import UnselectedChat from "../../components/UnselectedChat/UnselectedChat";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { userDmsQueryOptions, userFriendsQueryOptions } from "../../query-options";
import { useContext, useEffect } from "react";
import { SelectedChatContext } from "../../utils";
import { socket } from "../../actions";
import type { Status } from "@packages/utils";

const Conversations = () => {
  const queryClient = useQueryClient();

  const {data: dmUsers} = useSuspenseQuery(userDmsQueryOptions);

  const {data: friends} = useSuspenseQuery(userFriendsQueryOptions);

  const {selectedChatID} = useContext(SelectedChatContext);

  const selectedChat = selectedChatID && dmUsers.find(({user}) => ("name" in selectedChatID && user.name === selectedChatID.name));

  const kind = "user";

  useEffect(() => {
    dmUsers.forEach(({user}, i) => {
      socket.on(`status:${user.name}`, (status: Status) => {
        return queryClient.setQueryData(
          userDmsQueryOptions.queryKey, 
          prevUsers => {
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
      <ChatList 
        kind={kind}
        chats={dmUsers} 
        selectedChat={selectedChat}
        friends={friends}
      />
      {selectedChat ? 
        <Chat 
          key={selectedChat ? `${kind}-${selectedChat.user.name}` : null}
          kind={kind}
          selectedChat={selectedChat}
        /> : <UnselectedChat kind="user"/>}
    </>
  )
}

export default Conversations