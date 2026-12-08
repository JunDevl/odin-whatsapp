import "./chatlist.css";
import { Suspense, useContext, useEffect, useRef, useState, type InputEvent } from "react";
import type { DmUsers, MessageResponse, UserFriends, UserGroups } from "../../utils";
import NewChatModal from "../NewChatModal/NewChatModal";
import { SelectedChatContext } from "../../utils";
import type { EntityKind } from "@packages/utils";
import { cn } from "../../utils";
import ChatItem from "./ChatItem/ChatItem";
import { useQueryClient } from "@tanstack/react-query";

type Props<T extends EntityKind> = {
  kind: T
} & (T extends "user" ? {
  chats: DmUsers
  selectedChat?: DmUsers[number] | null
} : {
  chats: UserGroups
  selectedChat?: UserGroups[number] | null
})

const ChatList = <T extends EntityKind, >({ kind, chats, selectedChat }: Props<T>) => {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");

  const sortedChats = chats.sort((chat1, chat2) => {
    type ChatMessages = {
      [kind]: string;
      messages: {
          message: MessageResponse;
      }[];
    }

    const chat1Messages: ChatMessages | undefined = queryClient.getQueryData(
      [`${kind}_chats`, "user" in chat1 ? chat1.user.name : chat1.group.id]
    )!;

    const chat2Messages: ChatMessages | undefined = queryClient.getQueryData(
      [`${kind}_chats`, "user" in chat2 ? chat2.user.name : chat2.group.id]
    );

    if (!chat1Messages || !chat2Messages) return 0;

    const lastChat1MessageDate = new Date(chat1Messages.messages[chat1Messages.messages.length-1].message.sentAt);
    const lastChat2MessageDate = new Date(chat2Messages.messages[chat2Messages.messages.length-1].message.sentAt);

    if (lastChat1MessageDate >= lastChat2MessageDate) return 1;

    return -1;
  })

  const filteredChats = search !== "" ? sortedChats.filter(chat => {
    const lowerCaseSearch = search.toLowerCase();

    if ("status" in chat) {
      if (
        chat.user.name.toLowerCase().includes(lowerCaseSearch) || 
        chat.user.profile_name.toLowerCase().includes(lowerCaseSearch)
      ) return true;

      return chat.status === search;
    }

    if (
      chat.group.name.toLowerCase().includes(lowerCaseSearch) || 
      (chat.group.description && chat.group.description.toLowerCase().includes(lowerCaseSearch))
    ) return true;
  }) : []

  const isGroup = kind === "group";

  const {setSelectedChatID} = useContext(SelectedChatContext);

  const newChatModal = useRef<HTMLDialogElement>(null);
  const isUserSelected = selectedChat && "user" in selectedChat!;
  const isGroupSelected = selectedChat && "group" in selectedChat!;

  const capitalKind = `${kind[0].toUpperCase()}${kind.slice(1)}`;

  const handleSearch = (e: InputEvent<HTMLInputElement>) => {
    const target = e.target as HTMLInputElement;

    setSearch(target.value);
  }

  return (
    <nav id={`${kind}s-sidebar`} className="overflow-hidden flex flex-col">
      <NewChatModal kind={kind} ref={newChatModal}/>
      <button 
        id={`add_${kind}`} 
        onClick={() => newChatModal.current!.showModal()} 
        className="new-chat flex h-10 gap-2 justify-center items-center hover:bg-primary-500 active:bg-primary-400 bg-dark-400 m-0.5 rounded-full"
      >
        {!isGroup && 
         <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-6">
          <path d="M3 19C3.69137 16.6928 5.46998 16 9.5 16C13.53 16 15.3086 16.6928 16 19" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round"/>
          <path d="M13 9.5C13 11.433 11.433 13 9.5 13C7.567 13 6 11.433 6 9.5C6 7.567 7.567 6 9.5 6C11.433 6 13 7.567 13 9.5Z" stroke="currentColor" fill="none" strokeWidth="2"/>
          <path d="M15 6H21" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M18 3L18 9" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>}
        <p>{`${!isGroup ? "Add" : "Create"} ${capitalKind}`}</p>
      </button>
      <div className="list">
        <div id="search-chat" className="search m-2 bg-dark-500 h-8">
          <input type="text" placeholder={`Search ${capitalKind}`} onInput={handleSearch} value={search}/>
          <button className="search-icon">
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href="/icons.svg#search-magnifying-glass"/>
            </svg>
          </button>
        </div>
        <ul id={`${kind}s`} className="flex flex-col gap-1 px-1.5">
          <Suspense>
            {
              chats.length > 0 && (search !== "" ? filteredChats : sortedChats)
                .map((chat, i) => 
                  <ChatItem 
                    id={`${kind}-chats`}
                    kind={kind}
                    index={i}
                    key={i}
                    selected={
                      !!(isUserSelected && !isGroup ? 
                      "user" in chat && (selectedChat?.user.name === chat.user.name) :
                      (isGroupSelected && "group" in chat) &&
                      selectedChat?.group.id === chat.group.id)
                    }
                    chat={chat}
                    onClickCapture={e => {
                      const target = e.target as HTMLElement;

                      if (!target.classList.contains("chat-item")) return;

                      setSelectedChatID(() => {
                        if ("status" in chat) return { name: chat.user.name };

                        return { id: chat.group.id };
                      })
                    }}
                  />
                )
            }
            {(search !== "" && filteredChats.length === 0) && 
              <li 
                className={`chat-item ${kind} relative py-2`}
              >
                Search didn't match anything.
              </li>
            }
          </Suspense>
        </ul>
      </div>
    </nav>
  )
}

export default ChatList