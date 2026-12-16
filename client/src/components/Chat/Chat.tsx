import "./chat.css"

import Message from "./Message/Message";
import MessageInput from "./MessageInput/MessageInput";
import { cn } from "../../utils";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { editMessage } from "../../actions";
import { ErrorBoundary } from "react-error-boundary";
import ChatDetailModal  from "./ChatDetailModal/ChatDetailModal";
import type { DmUsers, MessageResponse, UserChatMessages, UserGroups } from "../../utils";
import type { EntityKind } from "@packages/utils";
import { deleteMesssages } from "../../actions";
import { chatMessagesQueryOptions, loggedUserQueryOptions } from "../../query-options";

type Props<T extends EntityKind> = T extends "user" ? {
  kind: T
  selectedChat: DmUsers[number]
} : {
  kind: T
  selectedChat: UserGroups[number]
}

const Chat = <T extends EntityKind,>({kind, selectedChat}: Props<T>) => {
  const isUserChat = "user" in selectedChat;

  const queryClient = useQueryClient();
  const {data: user} = useSuspenseQuery(loggedUserQueryOptions);

  const {data: {messages}, error} = useSuspenseQuery(chatMessagesQueryOptions(kind, isUserChat ? selectedChat.user.name : selectedChat.group.id));

  const details = useRef<HTMLDialogElement>(null);
  const messagesList = useRef<HTMLDivElement>(null);
  const [messagesTools, setMessagesTools] = useState<HTMLDialogElement | null>(null);

  const [selectedMessagesIndex, setSelectedMessagesIndex] = useState<Set<number>>(new Set());
  let selectedMessagesHasThirdParty = false;

  const selectedMessages = new Map<number, MessageResponse>((() => {
    const map: [[number, MessageResponse]] = ([] as unknown) as [[number, MessageResponse]];

    for (const index of Array.from(selectedMessagesIndex)) {
      const messageObj = messages[index];

      if (!messageObj) break;

      const {message} = messageObj;

      map.push([index, message]);
      if (!(message.sender.name === user?.name)) selectedMessagesHasThirdParty = true;
    }
  
    return map;
  })());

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

  const handleSingleMessageDelete = useCallback(async (
        message: MessageResponse, 
        messageIndex: number,
      ) => {
      const isUserSelected = "user" in selectedChat;

      const deletedMessages = await deleteMesssages([message.id], "user" in selectedChat ? {name: selectedChat.user.name} : {id: selectedChat.group.id});

      const deletedSingleMessage = deletedMessages[0]!;

      queryClient.setQueryData(
        chatMessagesQueryOptions(kind, isUserSelected ? selectedChat.user.name : selectedChat.group.id).queryKey,
        (prevChatMessages) => {
          if (!prevChatMessages) return;

          const newChatMessages: UserChatMessages = {...prevChatMessages};
          const newMessages = [...prevChatMessages.messages];

          newMessages[messageIndex] = { message: deletedSingleMessage };

          newChatMessages.messages = newMessages;

          return newChatMessages;
        }
      )
    },
    [kind, selectedChat, queryClient]
  )

  const handleMessageEdit = useCallback(async (
      message: MessageResponse, 
      messageIndex: number,
      newContent: string
    ) => {
      const isUserSelected = "user" in selectedChat;

      const editedMessage = await editMessage(message.id, newContent, "user" in selectedChat ? {name: selectedChat.user.name} : {id: selectedChat.group.id})

      queryClient.setQueryData(
        chatMessagesQueryOptions(kind, isUserSelected ? selectedChat.user.name : selectedChat.group.id).queryKey,
        (prevChatMessages) => {
          if (!prevChatMessages) return;

          const newChatMessages: UserChatMessages = {...prevChatMessages};
          const newMessages = [...prevChatMessages.messages];

          newMessages[messageIndex] = editedMessage;

          newChatMessages.messages = newMessages;

          return newChatMessages;
        }
      )
    }, 
    [kind, selectedChat, queryClient]
  );

  const handleMessageSelect = useCallback((index: number, selected: boolean) => {
    setSelectedMessagesIndex(prev => {
      if (prev.has(index) === selected) return prev;

      const newSelected = new Set(prev);

      if (selected) {newSelected.add(index)} else {newSelected.delete(index)};

      return newSelected;
    });
  }, []);

  useEffect(() => {
    const list = messagesList.current!;

    list.scrollTop = list.scrollHeight;

    const eventListeners = ["keyup","keydown"].map(eventType => {
      const listener = (e: any) => {
        document.onselectstart = () => !(e.key == "Shift" && e.shiftKey);
      };
      
      window.addEventListener(eventType, listener);

      return {type: eventType, listener};
    });

    return () => {
      for (const {type, listener} of eventListeners) window.removeEventListener(type, listener);
    }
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
    <div id="chat" className="flex flex-col flex-1 z-10">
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
      <main className="overflow-clip overflow-y-auto flex-1" ref={messagesList}>
        <ul
          id={`current-${kind}-messages`} 
          className="flex flex-col gap-1 p-1" 
        >
          <ErrorBoundary fallback={<p>An error ocurred: <br/>{error ? error.stack : ""}</p>}>
            <Suspense fallback={<p>Loading messages ...</p>}>
              {messages.map(({message}, i) => 
                <Message 
                  key={message.id}
                  user={user!} 
                  message={message} 
                  index={i}
                  selected={selectedMessagesIndex.has(i)}
                  onMessageDelete={handleSingleMessageDelete}
                  onMessageEdit={handleMessageEdit}
                  onSelect={handleMessageSelect}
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
        ref={setMessagesTools}
      >
        <div className="relative z-1 flex justify-between gap-1 [&>button]:rounded-full [&>button]:aspect-square [&>button:not(.close-tools):not(.delete)]:hover:bg-dark-400 [&>button>svg]:size-6">
          {!selectedMessagesHasThirdParty && 
            <>
              <button title="Delete message(s)" className="delete hover:bg-semantic-error-200" onClick={handleMessageDeleteBulk}>
                <svg xmlns="http://www.w3.org/2000/svg">
                  <use href="/icons.svg#delete-trash-can"/>
                </svg>
              </button>
              {(selectedMessagesIndex.size === 1 || (selectedMessagesIndex.size === 0 && (messagesTools && messagesTools.hasAttribute("open")))) && 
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
            onClick={() => setSelectedMessagesIndex(new Set())}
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