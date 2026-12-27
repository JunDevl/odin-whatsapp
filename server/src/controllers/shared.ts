export const MESSAGE_INCLUDE = {
  sender: { select: { name: true, profile_name: true } },
  attachedFile: {
    omit: { messageId: true }
  }
};