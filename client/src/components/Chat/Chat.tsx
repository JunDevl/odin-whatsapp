import "./chat.css"

import Message from "./Message/Message";
import MessageInput from "./MessageInput/MessageInput";
import { cn } from "../../utils";
import { Suspense, useEffect, useRef, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { editMessage, getLoggedUser, getMessagesFromChat } from "../../actions";
import { ErrorBoundary } from "react-error-boundary";
import ChatDetailModal  from "./ChatDetailModal/ChatDetailModal";
import UnselectedChat from "../UnselectedChat/UnselectedChat";
import type { DmUsers, Friend, GroupResponse, MessageResponse, UserChatMessages, UserFriends, UserGroups } from "../../utils";
import type { EntityKind, Status } from "@packages/utils";
import { deleteMesssages } from "../../actions";
import { chatMessagesQueryOptions, loggedUserQueryOptions } from "../../query-options";

type Props<T extends EntityKind> = T extends "user" ? {
  kind: T
  selectedChat?: DmUsers[number] | null
} : {
  kind: T
  selectedChat?: UserGroups[number] | null
}

const Chat = <T extends EntityKind,>({kind, selectedChat}: Props<T>) => {
  if (!selectedChat) return <UnselectedChat kind={kind}/>

  const {data: user} = useSuspenseQuery(loggedUserQueryOptions)
  
  const isUserChat = "user" in selectedChat;

  const {data: chatMessages, error} = useSuspenseQuery(chatMessagesQueryOptions(kind, isUserChat ? selectedChat.user.name : selectedChat.group.id))

  const queryClient = useQueryClient();

  const messages = chatMessages.messages;
  const details = useRef<HTMLDialogElement>(null);
  const messagesList = useRef<HTMLDivElement>(null);
  const messagesTools = useRef<HTMLDialogElement>(null);

  const [selectedMessagesIndex, setSelectedMessagesIndex] = useState<Set<number>>(new Set());
  const selectedMessages = new Map<number, MessageResponse>();
  let selectedMessagesHasThirdParty = false;

  const handleMessageDeleteBulk = async () => {
    const messagesIds = Array.from(selectedMessagesIndex).map(i => messages[i].message.id);

    const deletedMessages = await deleteMesssages(messagesIds, "user" in selectedChat ? {name: selectedChat.user.name} : {id: selectedChat.group.id});

    queryClient.setQueryData(
      chatMessagesQueryOptions(kind, "user" in selectedChat ? selectedChat.user.name : selectedChat.group.id).queryKey,
      (prevChatMessages) => {
        if (!prevChatMessages) return;

        const newChatMessages: UserChatMessages = {...prevChatMessages};
        const newMessages = [...newChatMessages.messages];

        for (const [i, deletedMessage] of deletedMessages.entries()) newMessages[i] = { message: deletedMessage }

        newChatMessages.messages = newMessages;

        return newChatMessages;
      }
    )
  }

  const handleSingleMessageDelete = async (
      message: MessageResponse, 
      messageIndex: number,
      chat: { user: Friend; status: Status; } | { group: GroupResponse; }
    ) => {
    const isUserSelected = "user" in chat;

    const deletedMessages = await deleteMesssages([message.id], "user" in chat ? {name: chat.user.name} : {id: chat.group.id});

    const deletedSingleMessage = deletedMessages[0]!;

    queryClient.setQueryData(
      chatMessagesQueryOptions(kind, isUserSelected ? chat.user.name : chat.group.id).queryKey,
      (prevChatMessages) => {
        if (!prevChatMessages) return;

        const newChatMessages: UserChatMessages = {...prevChatMessages};
        const newMessages = [...prevChatMessages.messages];

        newMessages[messageIndex] = { message: deletedSingleMessage };

        newChatMessages.messages = newMessages;

        return newChatMessages;
      }
    )
  }

  const handleMessageEdit = async (
    message: MessageResponse, 
    messageIndex: number,
    chat: { user: Friend; status: Status; } | { group: GroupResponse; },
    newContent: string
  ) => {
    const isUserSelected = "user" in chat;

    const editedMessage = await editMessage(message.id, newContent, "user" in chat ? {name: chat.user.name} : {id: chat.group.id})

    queryClient.setQueryData(
      chatMessagesQueryOptions(kind, isUserSelected ? chat.user.name : chat.group.id).queryKey,
      (prevChatMessages) => {
        if (!prevChatMessages) return;

        const newChatMessages: UserChatMessages = {...prevChatMessages};
        const newMessages = [...prevChatMessages.messages];

        newMessages[messageIndex] = editedMessage;

        newChatMessages.messages = newMessages;

        return newChatMessages;
      }
    )
  }

  for (const index of Array.from(selectedMessagesIndex)) {
    const messageObj = messages[index];

    if (!messageObj) break;

    const {message} = messageObj;

    selectedMessages.set(index, message);
    if (!(message.sender.name === user?.name)) selectedMessagesHasThirdParty = true;
  }

  useEffect(() => {
    for (const index of selectedMessagesIndex) {
      const checkbox: HTMLInputElement | null = document.querySelector(`input#select-button${index}`);

      if (!checkbox) break;

      checkbox.checked = false;
    }
    setSelectedMessagesIndex(new Set());

    const list = messagesList.current!;

    list.scrollTop = list.scrollHeight;

    ["keyup","keydown"].forEach(event => {
      window.addEventListener(event, (e: any) => {
        document.onselectstart = () => !(e.key == "Shift" && e.shiftKey);
      });
    });
  }, [selectedChat])

  useEffect(() => {
    const list = messagesList.current!;

    const messageBlockCountThreshold = 2; // how many messages up high should trigger scrolling on new messages

    const messageBlockHeight = 35.1; // estimate in pixels of the height of message blocks

    const scrollThreshold = 
      messageBlockHeight + // height of the new incoming message
      (messageBlockHeight * messageBlockCountThreshold)

    if (
      list.scrollHeight - (list.clientHeight + list.scrollTop) <=
      scrollThreshold
    ) {
      list.scrollTo({
        behavior: "smooth",
        top: list.scrollHeight + scrollThreshold,
      });
    }
  }, [messages])

  return (
    <div id="chat" className="flex flex-col flex-1 overflow-hidden">
      <ChatDetailModal ref={details} chat={selectedChat}/>
      <header id={`current-${kind}-details`} className="chat-header flex to-dark-500 shadow-2xl">
        <div className="details flex flex-1 cursor-pointer p-3 justify-center items-center gap-4" onClick={() => details.current!.showModal()}>
          <div className={cn("chat-image rounded-full bg-amber-400 size-10", isUserChat && selectedChat.status === "online" ? "bg-semantic-ok-600" : "bg-dark-200")}></div>
          <h2 className="chat-name">
            {isUserChat ? selectedChat.user.profile_name : selectedChat.group.name}
          </h2>
        </div>
        <div className="search search-message h-8 bg-dark-500 self-center mr-2">
          <input type="text" name="searchMessage" id="search-message" placeholder="Search Messages"/>
          <button>
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#search-magnifying-glass"/>
            </svg>
          </button>
        </div>
      </header>
      <main className="overflow-hidden overflow-y-auto flex-1" ref={messagesList}>
        <ul 
          id={`current-${kind}-messages`} 
          className="flex flex-col gap-1 p-1" 
        >
          <ErrorBoundary fallback={<p>An error ocurred: <br/>{error ? error.stack : ""}</p>}>
            <Suspense fallback={<p>Loading messages ...</p>}>
              {messages.map(({message}, i) => 
                <Message 
                  user={user!} 
                  message={message} 
                  chat={selectedChat} 
                  index={i} 
                  key={i}
                  onMessageDelete={() => handleSingleMessageDelete(message, i, selectedChat)}
                  onMessageEdit={(newContent: string) => handleMessageEdit(message, i, selectedChat, newContent)}
                  onSelect={s => setSelectedMessagesIndex(sm => {
                    const newSelected = new Set(sm);

                    s ? newSelected.add(i) : newSelected.delete(i);

                    return newSelected;
                  })}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </ul>
      </main>
      <dialog 
        id="messages-tool" 
        open={!!selectedMessagesIndex.size}
        className="bottom-4 rounded-4xl p-1 bg-dark-600"
        ref={messagesTools}
      >
        <div className="relative z-1 flex justify-between gap-1 [&>button]:rounded-full [&>button]:aspect-square [&>button:not(.close-tools):not(.delete)]:hover:bg-dark-400 [&>button>svg]:size-6">
          {!selectedMessagesHasThirdParty && 
            <>
              <button title="Delete message(s)" className="delete hover:bg-semantic-error-200" onClick={handleMessageDeleteBulk}>
                <svg xmlns="http://www.w3.org/2000/svg">
                  <use href="/icons.svg#delete-trash-can"/>
                </svg>
              </button>
              {(selectedMessagesIndex.size === 1 || (selectedMessagesIndex.size === 0 && (messagesTools.current && messagesTools.current.hasAttribute("open")))) && 
                <>
                  <button title="Edit message" onClick={() => {
                    const modal = document.querySelector(`dialog#edit-message-${Array.from(selectedMessagesIndex)[0]}`) as HTMLDialogElement;

                    modal.showModal();
                  }}>
                    <svg xmlns="http://www.w3.org/2000/svg">
                      <use href="/icons.svg#edit-pencil"/>
                    </svg>
                  </button>
                  <button title="Message info" onClick={() => {
                    const modal = document.querySelector(`dialog#detail-message-${Array.from(selectedMessagesIndex)[0]}`) as HTMLDialogElement;

                    modal.showModal();
                  }}>
                    <svg xmlns="http://www.w3.org/2000/svg">
                      <use href="/icons.svg#info"/>
                    </svg>
                  </button>
                </>
              }
            </>
          }
          <button title="Share message(s)">
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#share"/>
            </svg>
          </button>
          <button 
            className="close-tools absolute -right-8 hidden [dialog:hover>div>button]:block h-full aspect-square z-0"
            style={{padding: 0}}
            onClick={() => {
              setSelectedMessagesIndex(sm => {
                const newSelected = new Set(sm);

                newSelected.clear();

                return newSelected;
              })

              selectedMessagesIndex.forEach(i => {
                const checkbox = document.querySelector(`input#select-button${i}`) as HTMLInputElement;

                checkbox.checked = false;
              })
            }}
          >
            <svg className="size-5" xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#close2"/>
            </svg>
          </button>
        </div>
      </dialog>
      <MessageInput kind={kind} chat={selectedChat}/>
    </div>
  )
}

export default Chat