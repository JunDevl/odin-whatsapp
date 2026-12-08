// TYPESCRIPT UTILS
import type { Status } from "@packages/utils";
import type { User, Group, MemberOfGroup, Message, File as IFile } from "@types";
import type { Dispatch } from "react";

export type LoggedUserResponse = Omit<User, "id" | "password_hash">;

export type Friend = Omit<User, "id" | "email" | "password_hash">;

export type GroupResponse = Omit<Group, "createdAt"> & {createdAt: string};

export type UserFriends = {friendUser: Friend; status: Status}[];

export type DmUsers = {user: Friend, status: Status}[];

export type UserGroups = {group: GroupResponse}[];

export type GroupMemberResponse = Omit<MemberOfGroup, "userId" | "joinedAt"> & {
  user: Friend,
  status: Status,
  joinedAt: string
}

export type MessageResponse = Omit<Message, "sentAt" | "editedAt" | "deletedAt" | "senderId"> & { 
  sender: Friend,
  sentAt: string,
  editedAt: string | null,
  deletedAt: string | null,
  attachedFile: Omit<IFile, "messageId"> | null
}

export type ChatType<T> = T extends Friend ? {
  chat: Friend,
  status: "online" | "offline"
  lastMessage: MessageResponse
} : {
  chat: GroupResponse,
  lastMessage: MessageResponse
}

export type UserChatMessages = {
  messages: { message: MessageResponse }[]} 
    & ({ user: string } | { group: string });

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]): string => {
  return twMerge(clsx(inputs));
};

// REACT UTILS

import { createContext } from "react";

export type SelectedChatID = {
  id: string // If it's a group
} | {
  name: string // If it's a user
}

export const SelectedChatContext = createContext<{
  selectedChatID: SelectedChatID | null,
  setSelectedChatID: Dispatch<React.SetStateAction<SelectedChatID | null>>
}>({
  selectedChatID: null,
  setSelectedChatID: () => {}
});

export const FriendsContext = createContext<UserFriends | null>(null);

export const DmUsersContext = createContext<DmUsers | null>(null);

export const GroupsContext = createContext<UserGroups | null>(null);

