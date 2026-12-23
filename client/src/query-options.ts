import { queryOptions } from "@tanstack/react-query";
import { getGroupMembers, getInvitingGroup, getLoggedUser, getMessagesFromChat, getUserDmInteractedUsers, getUserFriends, getUserGroups } from "./actions";
import type { EntityKind } from "@packages/utils";

export const loggedUserQueryOptions = queryOptions({
  queryKey: ["user"],
  queryFn: () => getLoggedUser()
})

export const chatQueryOptions = <T extends EntityKind>(kind: T) => {
  if (kind === "user") return queryOptions({
    queryKey: ["user", "dms"],
    queryFn: () => getUserDmInteractedUsers(),
    staleTime: Infinity
  })
  
  return queryOptions({
    queryKey: ["user", "groups"],
    queryFn: () => getUserGroups(),
    staleTime: Infinity
  });
}

export const userFriendsQueryOptions = queryOptions({
  queryKey: ["user", "friends"],
  queryFn: () => getUserFriends(),
  staleTime: Infinity
})

export const chatMessagesQueryOptions = (kind: EntityKind, chatID: string) => queryOptions({
  queryKey: [`${kind}_chats`, chatID],
  queryFn: () => getMessagesFromChat(kind, chatID),
  staleTime: Infinity
})

export const groupMembersQueryOptions = (groupID: string) => queryOptions({
  queryKey: ["group_members", groupID],
  queryFn: () => getGroupMembers(groupID)
})

export const invitingGroupQueryOptions = (groupID: string) => queryOptions({
  queryKey: ["join_group"],
  queryFn: () => getInvitingGroup(groupID)
})