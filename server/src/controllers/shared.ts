const USER_SELECT = { name: true, profile_name: true }

export const SEEN_BY_SELECT = {
  seenAt: true,
  recieverUser: {
    select: USER_SELECT
  }
}

export const MESSAGE_INCLUDE = {
  sender: { select: USER_SELECT },
  attachedFile: {
    omit: { messageId: true }
  },
  seenBy: {
    select: SEEN_BY_SELECT
  }
};