WITH user_messages AS (
  SELECT CASE
      WHEN m."senderId" = $1 THEN mtu."recieverUserId"
      ELSE m."senderId"
    END AS other_id,
    m.id,
    m."senderId",
    m."sentAt"
  FROM "Message" m
    JOIN "MessageToUser" mtu ON mtu."messageId" = m.id
  WHERE m."senderId" = $1
    OR mtu."recieverUserId" = $1
),
contacts AS (
  SELECT "friendUserId" AS other_id
  FROM "FriendOfUser"
  WHERE "originUserId" = $1
  UNION
  SELECT other_id
  FROM user_messages
),
chats AS (
  SELECT other.id,
    other.name,
    other.profile_name,
    (
      array_agg(
        um.id
        ORDER BY um."sentAt" DESC,
          um.id DESC
      )
    ) [1] last_message_id,
    COUNT(*) FILTER (
      WHERE um."senderId" <> $1
        AND NOT EXISTS (
          SELECT 1
          FROM "MessageSeenByUser" s
          WHERE s."messageId" = um.id
            AND s."recieverUserId" = $1
        )
    )::int unread_messages
  FROM contacts c
    JOIN "User" other ON other.id = c.other_id
    LEFT JOIN user_messages um ON um.other_id = c.other_id
  GROUP BY other.id,
    other.name
)
SELECT json_build_object(
    'id',
    c.id,
    'name',
    c.name,
    'profile_name',
    c.profile_name
  ) AS user,
  json_build_object(
    'message',
    json_build_object(
      'id',
      m.id,
      'sender',
      json_build_object(
        'name',
        sender.name,
        'profile_name',
        sender.profile_name
      ),
      'content',
      m.content,
      'sentAt',
      m."sentAt",
      'attachedFile',
      CASE
        WHEN f."messageId" IS NOT NULL THEN json_build_object(
          'fileName',
          f."fileName",
          'sizeBytes',
          f."sizeBytes"
        )
        ELSE NULL
      END,
      'seenBy',
      json_array(
        SELECT json_build_object(
            'name',
            viewer.name,
            'profile_name',
            viewer.profile_name,
            'seenAt',
            s."seenAt"
          )
        FROM "MessageSeenByUser" s
          JOIN "User" viewer ON viewer.id = s."recieverUserId"
        WHERE s."messageId" = m.id
        ORDER BY s."seenAt"
      )
    )
  ) last_message,
  c.unread_messages
FROM chats c
  JOIN "Message" m ON m.id = c.last_message_id
  JOIN "User" sender ON sender.id = m."senderId"
  LEFT JOIN "File" f ON f."messageId" = m.id
ORDER BY m."sentAt" DESC;