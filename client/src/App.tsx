import { Outlet } from "react-router";
import Menu from "./components/Menu/Menu";
import { DmUsersContext, FriendsContext, GroupsContext, SelectedChatContext } from "./utils";
import type { DmUsers, Friend, GroupMemberResponse, MessageResponse, UserChatMessages, SelectedChatID } from "./utils"
import { useEffect, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { getUserDmInteractedUsers, getUserFriends, getUserGroups, socket } from "./actions";
import type { Status } from "@packages/utils";
import { ErrorBoundary } from "react-error-boundary";
import { queryClient } from "./main";

type RecieverChat = {id: string} | {name: string};

const addMessageToChat = (newMessage: { message: MessageResponse }, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const {message} = newMessage;
  const chatQueryKey = `${!isRecieverGroup ? "user" : "group"}_chats`;

  const notifyUser = () => {
    if (Notification.permission === "granted") 
      new Notification(
        `${message.sender.profile_name} sent:`, 
        { 
          body: `${message.content}`,
          icon: "/favicon.svg"
        }
      )
    
  }

  const dms: DmUsers = queryClient.getQueryData(["user", "dms"])!;

  if (!dms.find(({user}) => user.name === message.sender.name)) {
    // queryClient.setQueryData(
    //   ["user", "dms"],
    //   (prevUsers: DmUsers) => {
    //     const newDmUsers = [message.sender, ...prevUsers];
    //   }
    // )

    queryClient.fetchQuery({
      queryKey: ["user", "dms"],
      queryFn: () => getUserDmInteractedUsers(),
    })
  }

  queryClient.setQueryData(
    [chatQueryKey, !isRecieverGroup ? message.sender.name : reciever.id],
    (prevChatMessages: UserChatMessages | undefined) => {
      if (!prevChatMessages) return;

      const result = {
        [!isRecieverGroup ? "user" : "group"]: "user" in prevChatMessages ? message.sender.name : prevChatMessages.group,
        messages: [...prevChatMessages.messages, newMessage]
      } as UserChatMessages;

      return result;
    }
  )

  notifyUser();
}

const updateChatMessage = (updatedMessage: { message: MessageResponse }, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const {message} = updatedMessage;
  const chatQueryKey = `${!isRecieverGroup ? "user" : "group"}_chats`;

  return queryClient.setQueryData(
    [chatQueryKey, !isRecieverGroup ? message.sender.name : reciever.id],
    (prevChatMessages: UserChatMessages | undefined) => {
      if (!prevChatMessages) return;

      const messageIndex = prevChatMessages.messages.findIndex(prevMessage => prevMessage.message.id === updatedMessage.message.id);

      const newChatMessages = {...prevChatMessages};
      const newMessages = [...newChatMessages.messages];

      newChatMessages.messages = newMessages;
      newChatMessages.messages[messageIndex] = updatedMessage;

      return newChatMessages;
    }
  )
}

const removeChatMessage = (messageID: string, reciever: RecieverChat) => {
  const isRecieverGroup = "id" in reciever;
  const chatQueryKey = `${!isRecieverGroup ? "user" : "group"}_chats`;

  return queryClient.setQueryData(
    [chatQueryKey, !isRecieverGroup ? reciever.name : reciever.id],
    (prevChatMessages: UserChatMessages | undefined) => {
      if (!prevChatMessages) return;

      const messageIndex = prevChatMessages.messages.findIndex(message => message.message.id === messageID);

      const newChatMessages = {...prevChatMessages};
      const newMessages = [...newChatMessages.messages];

      newChatMessages.messages = newMessages;
      newChatMessages.messages.splice(messageIndex, 1);

      return newChatMessages;
    }
  )
}

const messageEvents = {
  recieveMessage: "recieveMessage",
  editMessage: "editMessage",
  deleteMessage: "deleteMessage"
}

socket.on(
  messageEvents.recieveMessage, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => addMessageToChat(message, reciever)
)

socket.on(
  messageEvents.editMessage, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => updateChatMessage(message, reciever)
)

socket.on(
  messageEvents.deleteMessage, 
  (
    message: { message: MessageResponse }, 
    reciever: RecieverChat
  ) => removeChatMessage(message.message.id, reciever)
)

const App = () => {
  // const queryClient = useQueryClient();

  const [selectedChatID, setSelectedChatID] = useState<SelectedChatID | null>(null);
  const selectedChatState = {selectedChatID, setSelectedChatID};

  const groups = useSuspenseQuery({
    queryKey: ["user", "groups"],
    queryFn: () => getUserGroups(),
    staleTime: Infinity
  });

  const dmUsers = useSuspenseQuery({
    queryKey: ["user", "dms"],
    queryFn: () => getUserDmInteractedUsers(),
    staleTime: Infinity
  });

  const friends = useSuspenseQuery({
    queryKey: ["user", "friends"],
    queryFn: () => getUserFriends(),
    staleTime: Infinity
  });

  useEffect(() => {
    if (dmUsers.error) return;

    const {data} = dmUsers;

    data.forEach(({user}, i) => {
      socket.on(`status:${user.name}`, (status: Status) => {
        return queryClient.setQueryData(
          ["user", "dms"], 
          (prevUsers: {user: Friend, status: Status}[]) => {
            const newUsers = [...prevUsers];

            const newUser = {...prevUsers[i]};

            newUsers[i] = newUser;

            newUser.status = status;

            return newUsers;
          }
        )
      })
    })

    // messageEventsSocketInit();

    return () => {
      data.forEach(({user}) => socket.off(`status:${user.name}`));
    }
  }, [dmUsers])

  useEffect(() => {
    if (groups.error) return;

    // const {data} = groups;

    // //TODO: implement this in the server-side as well

    // data.forEach(({group}, i) => {
    //   socket.on(
    //     `group:${group.id}:memberStatus`, 
    //     (status: Status, memberName: string) => queryClient.setQueryData(
    //       ["group_members", group.id], 
    //       (prevMembers: GroupMemberResponse[]) => {
    //         const newMembers = [...prevMembers];

    //         const memberIndex = newMembers.findIndex(member => member.member.name === memberName);

    //         newMembers[memberIndex].status = status;

    //         return newMembers;
    //       }
    //     )
    //   )

    //   socket.on(
    //     `group:${group.id}:memberJoined`, 
    //     (status: Status, newMember: Friend) => queryClient.setQueryData(
    //       ["group_members", group.id], 
    //       (prevMembers: GroupMemberResponse[]) => [
    //         ...prevMembers, {status, member: newMember}
    //       ]
    //     )
    //   )
    // })

    return () => {
      // data.forEach(({group}) => {
      //   socket.off(`group:${group.id}:memberStatus`);
      //   socket.off(`group:${group.id}:memberJoined`);
      // });
    };
  }, [groups])

  useEffect(() => {
    if (!("Notification" in window) || Notification.permission !== "default") return;
    
    if (Notification.permission === "default") Notification.requestPermission();
  }, [])

  return (
    <SelectedChatContext value={selectedChatState}>
      <Menu/>
      <div className="flex flex-1 gap-2 bg-dark-500 *:rounded-2xl py-1 [&>*:not(dialog)]:bg-dark-400" id="page">
        <ErrorBoundary fallback={<p>An error ocurred.</p>}>
          <FriendsContext value={friends.data}>
            <DmUsersContext value={dmUsers.data}>
              <GroupsContext value={groups.data}>
                <Outlet/>
              </GroupsContext>
            </DmUsersContext>
          </FriendsContext>
        </ErrorBoundary>
      </div>
    </SelectedChatContext>
  )
}

export default App
