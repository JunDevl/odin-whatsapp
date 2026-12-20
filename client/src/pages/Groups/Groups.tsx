import { useContext, useEffect, useRef } from "react";
import Chat from "../../components/Chat/Chat";
import ChatList from "../../components/ChatList/ChatList";
import { useParams } from "react-router";
import GroupInvitationModal from "../../components/GroupInvitationModal/GroupInvitationModal";
import UnselectedChat from "../../components/UnselectedChat/UnselectedChat";
import { useSuspenseQuery } from "@tanstack/react-query";
import { userFriendsQueryOptions, userGroupsQueryOptions } from "../../query-options";
import { SelectedChatContext } from "../../utils";

const Groups = () => {
  const params = useParams();

  const joinGroupID = params.groupID;

  const joinGroupModal = useRef<HTMLDialogElement>(null);

  const {data: groups} = useSuspenseQuery(userGroupsQueryOptions);

  const {data: friends} = useSuspenseQuery(userFriendsQueryOptions);

  const {selectedChatID} = useContext(SelectedChatContext);

  const selectedChat = selectedChatID && groups.find(({group}) => ("id" in selectedChatID && group.id === selectedChatID.id));

  const kind = "group";

  useEffect(() => {
    if (joinGroupID) joinGroupModal.current!.showModal()
  }, []);

  return (
    <>
      <ChatList 
        kind={kind} 
        chats={groups} 
        selectedChat={selectedChat}
        friends={friends}
      />
      {selectedChat ? 
        <Chat 
          key={selectedChat ? `${kind}-${selectedChat.group.id}` : null}
          kind={kind} 
          selectedChat={selectedChat}
        /> : <UnselectedChat kind="group"/>}
      {params.groupID && <GroupInvitationModal ref={joinGroupModal}/>}
    </>
  )
}

export default Groups