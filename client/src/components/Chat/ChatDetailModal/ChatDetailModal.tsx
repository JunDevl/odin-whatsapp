import { useContext, useEffect } from "react";
import { cn, SelectedChatContext } from "../../../utils";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import type { ComponentProps, RefObject } from "react";
import type { UserGroups } from "../../../utils";
import type { Status } from "@packages/utils";
import { groupMembersQueryOptions } from "../../../query-options";
import { socket } from "../../../socket";

type GroupDetailsProps = {
  chat: UserGroups[number]
}

const GroupDetails = ({chat}: GroupDetailsProps) => {
  const queryClient = useQueryClient();

  const {group} = chat;

  const {data: members} = useSuspenseQuery(groupMembersQueryOptions(group.id))

  useEffect(() => {
    members.forEach(({user}, i) => {
      socket.on(`status:${user.name}`, (status: Status) => {
        return queryClient.setQueryData(
          groupMembersQueryOptions(group.id).queryKey, 
          (prevMembers) => {
            if (!prevMembers) return;

            const updatedMember = {...prevMembers[i]};

            updatedMember.status = status;

            const newMembers = [...prevMembers];

            newMembers[i] = updatedMember;

            return newMembers;
          }
        )
      })
    })

    return () => members.forEach(({user}) => socket.off(`status:${user.name}`));
  }, [members])

  return <>
    <h2 className="group-name">
      {group.name}
      <sub className="created-date ml-1">{format(group.createdAt, "P")}</sub>
    </h2>
    <h3 className="mt-5">
      {group.description}
    </h3>
    <fieldset className="mt-8 flex flex-col border border-dark-400 rounded-2xl p-3 gap-2 self-center">
      <h3 className="self-start">Members:</h3>
      <ul className="flex-1 bg-dark-900 rounded-2xl">
        {members.map(member => <li key={member.user.name} className="flex justify-start border border-dark-300 rounded-2xl p-2 px-4">
          <p className="group flex items-center justify-center gap-2">
            <span 
              className={cn(
                `block size-2 rounded-full`, 
                member.status === "online" ? 
                "bg-semantic-ok-600" : "bg-dark-200"
              )}
            >
              
            </span>
            {member.user.profile_name}
            {member.authority !== "member" && <sup className="ml-1">{member.authority}</sup>}
          </p>
        </li>)}
      </ul>
    </fieldset>
  </>
}

type Props = {
  ref: RefObject<HTMLDialogElement | null>
} & Omit<ComponentProps<"dialog">, "className" | "ref">

const ChatDetailModal = ({...props}: Props) => {
  const {selectedChat} = useContext(SelectedChatContext);

  const {kind, chat} = selectedChat!;

  const modal = props.ref;

  return (
    <dialog {...props} className="modal open:flex flex-col">
      {kind === "user" && 
        <>
          <p>{chat.user.profile_name}</p>
          <p>{chat.user.name}</p>
        </>
      }
      {kind == "group" && <GroupDetails chat={chat}/>}
      <button 
        onClick={() => modal.current!.close()}
        className="button hover:bg-dark-300 active:bg-dark-400 self-center mt-5"
      >
        Back
      </button>
    </dialog>
  )
}

export default ChatDetailModal