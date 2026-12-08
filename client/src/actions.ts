import { io } from "socket.io-client";
import type { GroupMemberResponse, MessageResponse, LoggedUserResponse, UserFriends, UserGroups, GroupResponse, DmUsers, UserChatMessages } from "./utils";
import type { EntityKind } from "@packages/utils";

export const socket = io(`${import.meta.env["PROD"] ? "wss" : "ws"}://${import.meta.env["VITE_SERVER_PATH"]}`, {
  withCredentials: true,
  transports: ["websocket"]
});

const ORIGIN_API_URL = `${import.meta.env["PROD"] ? "https" : "http"}://${import.meta.env["VITE_SERVER_PATH"]}/api`

// REST API ACTIONS BELOW

export const createUser = async (formData: FormData) => {
  const data = Object.fromEntries(formData.entries());

  const userResponse = await fetch(`${ORIGIN_API_URL}/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  if (!userResponse.ok) throw new Error(await userResponse.text());

  const created = await userResponse.text();

  return created;
}

export const editUserData = async (formData: FormData) => {
  const data = Object.fromEntries(formData.entries());

  const userResponse = await fetch(`${ORIGIN_API_URL}/users`, {
    method: "PATCH",
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  if (!userResponse.ok) throw new Error(await userResponse.text());

  const edited = await userResponse.text();

  return edited;
}

export const loginUser = async (formData: FormData) => {
  const data = Object.fromEntries(formData.entries());

  const userResponse = await fetch(`${ORIGIN_API_URL}/users/auth`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  if (!userResponse.ok) {
    if (userResponse.status === 404 || userResponse.status === 401) return await userResponse.text();
    throw new Error(await userResponse.text());
  }

  const {username} = await userResponse.json() as {username: string};

  const ack = await socket.emitWithAck("login", username);

  return userResponse.statusText;
}

export const logoutUser = async () => {
  const logoutResponse = await fetch(`${ORIGIN_API_URL}/users/auth`, {
    method: "DELETE",
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    }
  });

  if (!logoutResponse.ok) throw new Error(await logoutResponse.text());

  const {username} = await logoutResponse.json() as {username: string};

  const ack = await socket.emitWithAck("logout", username);

  return logoutResponse.statusText;
}

export const getLoggedUser = async () => {
  const userResponse = await fetch(`${ORIGIN_API_URL}/users`, {
    credentials: "include"
  });

  if (!userResponse.ok) {
    if (userResponse.status === 404 || userResponse.status === 401) return null;
    throw new Error(await userResponse.text());
  }

  const user: LoggedUserResponse = await await userResponse.json();

  return user;
}

export const getUserFriends = async () => {
  const fetchedFriends = await fetch(`${ORIGIN_API_URL}/users/friends`, {
    credentials: "include"
  });

  if (!fetchedFriends.ok) throw new Error(await fetchedFriends.text());

  const friends: UserFriends = await fetchedFriends.json();

  return friends;
}

export const getUserDmInteractedUsers = async () => {
  const fetchedDmUsers = await fetch(`${ORIGIN_API_URL}/messages/users`, {
    credentials: "include"
  });

  if (!fetchedDmUsers.ok) throw new Error(await fetchedDmUsers.text());

  const friends: DmUsers = await fetchedDmUsers.json();

  return friends;
}

export const addFriend = async (name: string) => {
  const data = { name };

  const addedFriend = await fetch(`${ORIGIN_API_URL}/users/friends`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  })

  if (!addedFriend.ok) throw new Error(await addedFriend.text());

  const added = await addedFriend.text();

  return added;
}

export const removeFriend = async (name: string) => {
  const removedFriend = await fetch(`${ORIGIN_API_URL}/users/friends/${name}`, {
    method: "DELETE",
    credentials: "include"
  })

  if (!removedFriend.ok) throw new Error(await removedFriend.text());

  const removed = await removedFriend.text();

  return removed;
}

export const createGroup = async (name: string, description?: string) => {
  const data = {name, description};

  const createdGroup = await fetch(
    `${ORIGIN_API_URL}/groups`, { 
      credentials: "include",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }
  )

  if (!createdGroup.ok) throw new Error(await createdGroup.text());

  const group = await createdGroup.text();

  return group;
}

export const getUserGroups = async () => {
  const fetchedGroups = await fetch(`${ORIGIN_API_URL}/users/groups`, {
    credentials: "include"
  });

  if (!fetchedGroups.ok) throw new Error(await fetchedGroups.text());

  const groups: UserGroups = await fetchedGroups.json();

  return groups;
}

export const getGroupMembers = async (id: string) => {
  const fetchedMembers = await fetch(
    `${ORIGIN_API_URL}/groups/${id}/members`, 
    { credentials: "include" }
  );

  if (!fetchedMembers.ok) throw new Error(await fetchedMembers.text());

  const members: GroupMemberResponse[] = await fetchedMembers.json();

  return members;
}

export const getMessagesFromChat = async (chatKind: EntityKind, chatIdentification: string) => {
  type DerivedUnionObject<T extends string = EntityKind> =
    T extends string ? { [K in T]: string } : never;

  const result = {
    [chatKind]: chatIdentification,
    messages: [] as { message: MessageResponse }[]
  } as UserChatMessages;

  if (chatIdentification === "") return result;

  const messagesResponse = await fetch(
    `${ORIGIN_API_URL}/messages/${chatKind}s/${chatIdentification}`, 
    { credentials: "include" }
  )

  if (!messagesResponse.ok) throw new Error(await messagesResponse.text());

  result.messages = await messagesResponse.json()

  return result;
}

export const getMessageFileAttachment = async (id: string, fileName: string) => {
  const downloadedFile = await fetch(
    `${ORIGIN_API_URL}/messages/${id}/file/${fileName}`,
    {
      credentials: "include"
    }
  )

  if (!downloadedFile.ok) throw new Error(await downloadedFile.text());

  const file = await downloadedFile.blob();

  return file;
}

export const getInvitingGroup = async (id: string) => {
  const groupResponse = await fetch(
    `${ORIGIN_API_URL}/groups/${id}`,
    { credentials: "include" }
  )

  if (!groupResponse.ok) throw new Error(await groupResponse.text());

  const group: GroupResponse = await groupResponse.json();

  return group;
}

export const joinGroup = async (id: string) => {
  const joinGroup = await fetch(
    `${ORIGIN_API_URL}/groups/${id}/members`,
    { 
      method: "POST",
      credentials: "include"
    }
  );

  if (!joinGroup.ok) throw new Error(await joinGroup.text());

  const joined = await joinGroup.text();

  return joined;
}

export const leaveGroup = async (id: string) => {
  const joinGroup = await fetch(
    `${ORIGIN_API_URL}/groups/${id}/members`,
    { 
      method: "DELETE",
      credentials: "include" 
    }
  );

  if (!joinGroup.ok) throw new Error(await joinGroup.text());

  const joined = await joinGroup.text();

  return joined;
}

// WEBSOCKET ACTIONS BELOW

export const createMessage = async (content: string, chat: {name: string} | {id: string}, attachment: File | null) => {
  const isUser = "name" in chat;

  const kind = isUser ? "user" : "group";

  const reciever = {
    kind, 
    [isUser ? "name" : "id"]: isUser ? chat.name : chat.id
  } as const;

  let createdMessage: {data: { message: MessageResponse } } | {data: null, error: any};

  try {
    createdMessage = await socket.emitWithAck(
      "createMessage", 
      content, 
      reciever, 
      attachment && {fileName: attachment.name, sizeBytes: attachment.size}, 
      attachment
    );
  } catch (e) {throw new Error(e as any)}

  if ("error" in createdMessage) throw new Error(createdMessage.error);

  const {data} = createdMessage;

  return data;
}

export const editMessage = async (id: string, content: string, chat: {name: string} | {id: string}) => {
  const isUser = "name" in chat;

  const kind = isUser ? "user" : "group";

  const reciever = {
    kind, 
    [isUser ? "name" : "id"]: isUser ? chat.name : chat.id
  } as const;
  
  let editedMessage: {data: { message: MessageResponse } } | {data: null, error: any};

  try {editedMessage = await socket.emitWithAck("editMessage", id, content, reciever)} 
  catch (e) {throw new Error(e as any)}

  if ("error" in editedMessage) throw new Error(editedMessage.error);

  const {data} = editedMessage;

  return data;
}

export const deleteMesssages = async (ids: string[], chat: {name: string} | {id: string}) => {
  const isUser = "name" in chat;

  const kind = isUser ? "user" : "group";

  const reciever = {
    kind, 
    [isUser ? "name" : "id"]: isUser ? chat.name : chat.id
  } as const;

  let deletedMessages: {data: MessageResponse[] } | {data: null, error: any};

  try {deletedMessages = await socket.emitWithAck("deleteMessages", ids, reciever)} 
  catch (e) {throw new Error(e as any)}

  if ("error" in deletedMessages) throw new Error(deletedMessages.error);

  const {data} = deletedMessages;

  return data;
}