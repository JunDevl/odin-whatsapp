import Chat from "../../components/Chat/Chat";
import ChatList from "../../components/ChatList/ChatList";
import UnselectedChat from "../../components/UnselectedChat/UnselectedChat";
import { useSuspenseQuery } from "@tanstack/react-query";
import { userDmsQueryOptions } from "../../query-options";
import { useContext } from "react";
import { SelectedChatContext } from "../../utils";

const Conversations = () => {
  const {data: dmUsers} = useSuspenseQuery(userDmsQueryOptions);

  const {selectedChatID} = useContext(SelectedChatContext);

  const selectedChat = selectedChatID && dmUsers.find(({user}) => ("name" in selectedChatID && user.name === selectedChatID.name));

  const kind = "user";

  return (
    <>
      <ChatList 
        kind={kind}
        chats={dmUsers} 
        selectedChat={selectedChat}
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