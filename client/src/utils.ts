// TYPESCRIPT UTILS
import type { EntityKind, Status } from "@packages/utils";
import type { User, Group, MemberOfGroup, Message, File as IFile } from "@types";
import type { Dispatch } from "react";

export type LoggedUserResponse = Omit<User, "id" | "password_hash">;

export type Friend = Omit<User, "id" | "email" | "password_hash">;

export type GroupResponse = Omit<Group, "createdAt"> & {createdAt: string};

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

// export type ChatType<T> = T extends Friend ? {
//   chat: Friend,
//   status: "online" | "offline"
//   lastMessage: MessageResponse
// } : {
//   chat: GroupResponse,
//   lastMessage: MessageResponse
// }

export type UserChatMessages = {
  messages: { message: MessageResponse }[]} 
    & ({ user: string } | { group: string });

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]): string => {
  return twMerge(clsx(inputs));
};

export type ChatLimit = "silenced" | null

type LocalStorageData = {
  chatLimit?: {
    users?: Record<string, ChatLimit>
    groups?: Record<string, ChatLimit>
  }
}

export class LocalStorageHandler extends Storage {
  constructor() {super()}

  static setItemTyped<T extends keyof LocalStorageData>(key: T, value: LocalStorageData[T]): void {
    localStorage.setItem(key, JSON.stringify(value));
  }

  static getItemTyped<T extends keyof LocalStorageData>(key: T): LocalStorageData[T] | null {
    const storageItem = localStorage.getItem(key);

    const data = storageItem ? JSON.parse(storageItem) as LocalStorageData[T] : null;

    return data;
  }
}

// REACT UTILS

export type UserFriends = {friendUser: Friend; status: Status}[];

export type DmUsers = {user: Friend, status: Status}[];

export type UserGroups = {group: GroupResponse}[];

export type ExactEntityKind<T extends Record<EntityKind, unknown> & Record<Exclude<keyof T, EntityKind>, never>> = T;

export type ChatByKind = ExactEntityKind<{
  user: DmUsers[number];
  group: UserGroups[number];
}>;

export type ChatKind = {
  [K in EntityKind]: { kind: K; chat: ChatByKind[K] };
}[EntityKind];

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