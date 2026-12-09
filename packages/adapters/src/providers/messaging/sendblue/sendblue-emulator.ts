export interface EmulatorInboundInput {
  fromNumber: string;
  content: string;
  groupId?: string;
  groupName?: string;
  participants?: string[];
  handle?: string;
  mediaUrl?: string;
  /** The network the message arrived on; iMessage unless set. */
  service?: "iMessage" | "SMS" | "RCS";
  /** The send time to report; a strictly increasing one unless set. */
  dateSent?: string;
}
