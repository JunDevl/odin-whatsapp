import { useContext, useEffect, useRef } from "react";
import Chat from "../../components/Chat/Chat";
import { useParams } from "react-router";
import GroupInvitationModal from "../../components/GroupInvitationModal/GroupInvitationModal";
import UnselectedChat from "../../components/UnselectedChat/UnselectedChat";
import { SelectedChatContext } from "../../utils";
import ChatListContainer from "../../components/ChatList/ChatList";

const Groups = () => {
  const params = useParams();

  const joinGroupID = params.groupID;

  const joinGroupModal = useRef<HTMLDialogElement>(null);

  const {selectedChat} = useContext(SelectedChatContext);

  const kind = "group";

  useEffect(() => {
    if (joinGroupID) joinGroupModal.current!.showModal()
  }, []);

  return (
    <>
      <ChatListContainer kind={kind}/>
      {selectedChat && selectedChat.kind === "group" ? 
        <Chat 
          key={`${kind}-${selectedChat.chat.group.id}`}
        /> : <UnselectedChat kind={kind}/>}
      {params.groupID && <GroupInvitationModal ref={joinGroupModal}/>}
    </>
  )
}

export default Groups