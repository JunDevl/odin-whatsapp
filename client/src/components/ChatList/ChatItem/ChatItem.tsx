import "./chatitem.css";

import type { EntityKind } from "@packages/utils";
import { cn, type DmUsers, type UserGroups } from "../../../utils";
import { useRef, useState, type ComponentProps } from "react";
import { ContextMenu, MenuItem } from "../../ContextMenu/ContextMenu";

type Props = {
  kind: EntityKind
  selected: boolean
  chat: DmUsers[number] | UserGroups[number]
} & ComponentProps<"li">

const ChatItem = ({ kind, selected, chat, className, ...props }: Props) => {
  const id = "user" in chat ? chat.user.name : chat.group.id;

  const [hovering, setHovering] = useState(false);
  const [menuActive, setMenuActive] = useState(false);

  const selectArrowIcon = useRef<SVGSVGElement>(null);
  const chatContextMenu = useRef<HTMLDialogElement>(null);

  return (
    <li 
      {...props}
      className={cn(`chat-item ${kind} relative hover:bg-dark-300 cursor-pointer data-[selected=true]:bg-dark-300 p-2 rounded-md flex items-center gap-3 h-14`, className)} 
      data-selected={selected}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <div className="chat_id flex flex-1 items-center gap-8">
        <span 
          className={cn(
            `status block size-9 rounded-full`, 
            (chat && "status" in chat) 
            && chat.status === "online" ? 
            "bg-semantic-ok-600" : "bg-dark-200"
          )}
        ></span>
        <div className="name flex flex-col justify-center items-start flex-1">
          <span className="text-md">{"status" in chat ?
            chat.user.profile_name :
            chat.group.name
          }</span>
          {"status" in chat && 
            <span className="text-[0.8rem] text-light-900">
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
        <MenuItem name="test">
          <svg xmlns="http://www.w3.org/2000/svg">
            <use href="/icons.svg#edit-pencil"/>
          </svg>
        </MenuItem>
      </ContextMenu>
    </li>
  )
}

export default ChatItem