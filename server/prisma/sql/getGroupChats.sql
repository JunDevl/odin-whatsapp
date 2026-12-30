WITH group_messages AS (
  SELECT mtg."recieverGroupId" group_id,
    m.id,
    m."senderId",
    m."sentAt"
  FROM "Message" m
    JOIN "MessageToGroup" mtg ON mtg."messageId" = m.id
),
groups AS (
  SELECT "groupId" group_id
  FROM "MemberOfGroup" m
  WHERE m."userId" = $1
),
chats AS (
  SELECT other.*,
    (
      array_agg(
        gm.id
        ORDER BY gm."sentAt" DESC,
          gm.id DESC
      )
    ) [1] last_message_id,
    COUNT(*) FILTER (
      WHERE gm."senderId" <> $1
        AND NOT EXISTS (
          SELECT 1
          FROM "MessageSeenByUser" s
          WHERE s."messageId" = gm.id
            AND s."recieverUserId" = $1
        )
    )::int unread_messages
  FROM groups g
    JOIN "Group" other ON other.id = g.group_id
    LEFT JOIN group_messages gm ON gm.group_id = other.id
  GROUP BY other.id
)
SELECT json_build_object(
    'id',
    c.id,
    'name',
    c.name,
    'description',
    c.description,
    'createdAt',
    c."createdAt"
  ) AS group,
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