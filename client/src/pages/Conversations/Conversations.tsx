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

  return (
    <>
      <ChatList kind="user" chats={dmUsers} selectedChat={selectedChat}/>
      {selectedChat ? <Chat kind="user" selectedChat={selectedChat}/> : <UnselectedChat kind="user"/>}
    </>
  )
}

export default Conversations