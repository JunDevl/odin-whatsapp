import "./chatitem.css";

import { cn, LocalStorageHandler } from "../../../utils";
import type { ChatKind, ChatLimit } from "../../../utils";
import { useRef, useState, type ComponentProps } from "react";
import { ContextMenu, MenuItem } from "../../ContextMenu/ContextMenu";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { userFriendsQueryOptions } from "../../../query-options";
import { addFriend, removeFriend } from "../../../actions";

type Props = {
  selected: boolean
} & ChatKind
  & ComponentProps<"li">

const ChatItem = ({ kind, selected, chat, className, ...props }: Props) => {
  const pluralKind = `${kind}s` as const;
  const isUser = kind == "user";
  const id = isUser ? chat.user.name : chat.group.id;

  const {data: friends} = useSuspenseQuery(userFriendsQueryOptions);

  const [hovering, setHovering] = useState(false);
  const [menuActive, setMenuActive] = useState(false);
  const [chatLimit, setChatLimit] = useState<ChatLimit>(() => {
    const initial = LocalStorageHandler.getItemTyped("chatLimit");

    return initial && initial[pluralKind] && initial[pluralKind][id] || null
  });

  const selectArrowIcon = useRef<SVGSVGElement>(null);
  const chatContextMenu = useRef<HTMLDialogElement>(null);

  const queryClient = useQueryClient();

  const friendIndex = isUser ? friends.findIndex(friend => friend.friendUser.name === chat.user.name) : null;
  const isUserFriend = friendIndex !== null && friendIndex !== -1;

  const handleAddFriend = async () => {
    if (!isUser) return;

    await addFriend(chat.user.name);

    queryClient.setQueryData(userFriendsQueryOptions.queryKey, prevFriends => {
      if (!prevFriends) return;

      const newFriends = [...prevFriends, {friendUser: chat.user}];

      return newFriends;
    })
  }

  const handleRemoveFriend = async () => {
    if (!isUser) return;

    await removeFriend(chat.user.name);

    queryClient.setQueryData(userFriendsQueryOptions.queryKey, prevFriends => {
      if (!prevFriends || !isUserFriend) return;

      const newFriends = [...prevFriends].splice(friendIndex + 1);

      return newFriends;
    })
  }

  const handleSilenceChat = () => {
    let result = LocalStorageHandler.getItemTyped("chatLimit");

    if (chatLimit === "silenced") {
      result = {...result, [pluralKind]: { ...result![pluralKind], [id]: null } };

      LocalStorageHandler.setItemTyped("chatLimit", result);
      setChatLimit(null);
      return;
    }

    if (result) result[pluralKind]![id] = "silenced";
    else result = { [pluralKind]: { [id]: "silenced" } };

    LocalStorageHandler.setItemTyped("chatLimit", result);
    setChatLimit("silenced");
  }

  return (
    <li 
      {...props}
      className={cn(`chat-item ${kind} relative hover:bg-dark-300 cursor-pointer data-[selected=true]:bg-dark-300 p-2 rounded-md flex items-center gap-2 h-14`, className)} 
      data-selected={selected}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <div className="chat_id flex flex-1 items-center gap-6">
        <span 
          className={cn(
            `status block size-9 rounded-full`, 
            (chat && isUser) 
            && chat.status === "online" ? 
            "bg-semantic-ok-600" : "bg-dark-200"
          )}
        ></span>
        <div className="name flex-1 flex flex-col justify-center">
          <div className="text-md flex-1 flex justify-between items-center">
            <span className="text-left flex-1">{isUser ?
              chat.user.profile_name :
              chat.group.name
            }</span>
            <span>{isUserFriend &&
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" className="w-3.5">
                <use href="/icons.svg#user"/>
              </svg>
            }</span>
          </div>
          {isUser && 
            <span className="text-left text-[0.8rem] text-light-900">
              @{chat.user.name}
            </span>
          }
        </div>
      </div>
      <button
        popoverTarget={`${id}-chat-menu`}
        className={cn("chat-menu-arrow rounded-full select-none size-9.5 flex justify-center items-center hover:bg-dark-200", (!menuActive && !hovering) && "invisible")}
      >
        <svg className="arrow-icon size-full" xmlns="http://www.w3.org/2000/svg" ref={selectArrowIcon}>
          <use href="/icons.svg#select-arrow"/>
        </svg>
      </button>
      <ContextMenu 
        id={`${id}-chat-menu`}
        className="chat-menu [&>ul>li>button]:bg-dark-500 [&>ul>li>button:not(.delete)]:hover:bg-dark-600"
        ref={chatContextMenu}
        onToggle={(e) => setMenuActive(e.newState === "open" ? true : false)}
        onBeforeToggle={() => {
          selectArrowIcon.current!.classList.toggle("open");
        }}
      >
        <MenuItem name={`${chatLimit === "silenced" ? "enable" : "disable"} notifications`} onClick={handleSilenceChat}>
          <svg xmlns="http://www.w3.org/2000/svg">
            {chatLimit === "silenced" ? <use href="/icons.svg#silenced"/> : <use href="/icons.svg#unsilenced"/>}
          </svg>
        </MenuItem>
        {isUser &&
          <MenuItem 
            name={`${isUserFriend ? "remove" : "add"} friend`}
            onClick={!isUserFriend ? handleAddFriend : handleRemoveFriend}
          >
            <svg xmlns="http://www.w3.org/2000/svg">
              <use href={`/icons.svg#${isUserFriend ? "remove-user" : "add-user"}`}/>
            </svg>
          </MenuItem>
        }
      </ContextMenu>
    </li>
  )
}

export default ChatItem