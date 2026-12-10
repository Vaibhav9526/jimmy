import type { MessagingCapabilities, MessagingInboundMessage } from "@jimmy/adapter-kit";

export interface TeamChatEmulatorInbound {
  handle?: string;
  threadId?: string;
  isDirect?: boolean;
  from?: string;
  fromLabel?: string | null;
  channelName?: string | null;
  participants?: string[];
  content: string;
  mediaUrl?: string | null;
  workspaceId?: string;
  conversationKey?: string;
  kind?: MessagingInboundMessage["kind"];
  replyThreadId?: string | null;
  senderIsBot?: boolean;
  participantNames?: string[];
}

export interface TeamChatEmulatorSentPost {
  threadId: string;
  body: string;
  handle: string;
}

export interface MessagingTeamChatEmulatorOptions {
  provider?: string;
  capabilities?: Partial<MessagingCapabilities>;
}
