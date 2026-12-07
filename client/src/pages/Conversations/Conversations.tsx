import Chat from "../../components/Chat/Chat";
import ChatList from "../../components/ChatList/ChatList";
import { useContext, useEffect } from "react";
import { DmUsersContext, SelectedChatContext } from "../../utils";

type Props = {}

const Conversations = (props: Props) => {
  const dmUsers = useContext(DmUsersContext)!;
  const {selectedChatID} = useContext(SelectedChatContext);

  const selectedDmUserID = selectedChatID && selectedChatID as {name: string};

  const selectedChat = selectedChatID && dmUsers.find(({user}) => user.name === selectedDmUserID?.name);

  return (
    <>
      <ChatList kind="user" chats={dmUsers} selectedChat={selectedChat}/>
      <Chat kind="user" selectedChat={selectedChat}/>
    </>
  )
}

export default Conversations