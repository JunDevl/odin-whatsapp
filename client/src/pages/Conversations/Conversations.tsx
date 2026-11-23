import Chat from "../../components/Chat/Chat";
import ChatList from "../../components/ChatList/ChatList";
import { useContext } from "react";
import { FriendsContext, SelectedChatContext } from "../../utils";

type Props = {}

const Conversations = (props: Props) => {
  const friends = useContext(FriendsContext)!;
  const {selectedChatID} = useContext(SelectedChatContext);

  const selectedFriendID = selectedChatID && selectedChatID as {name: string};

  const selectedChat = selectedChatID && friends.find(({friendUser}) => friendUser.name === selectedFriendID?.name);

  return (
    <>
      <ChatList kind="friend" chats={friends} selectedChat={selectedChat}/>
      <Chat kind="friend" selectedChat={selectedChat}/>
    </>
  )
}

export default Conversations