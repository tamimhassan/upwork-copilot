export type MessageType =
  | 'EXTRACT_JOBS'
  | 'JOBS_EXTRACTED'
  | 'SCORE_JOBS'
  | 'JOBS_SCORED'
  | 'GENERATE_DRAFT'
  | 'DRAFT_GENERATED'
  | 'GET_FEATURE_FLAGS'
  | 'FEATURE_FLAGS_RESULT'
  | 'GET_PARSER_HEALTH'
  | 'PARSER_HEALTH_RESULT'
  | 'GET_SCORED_JOBS'
  | 'SCORED_JOBS_RESULT'
  | 'PARSER_HEALTH_REPORT'
  | 'OPEN_SIDEPANEL'
  | 'CLEAR_BADGE'
  | 'PLAY_ALERT_SOUND';

export interface ExtensionMessage {
  type: MessageType;
  payload?: unknown;
}

export function sendMessage(message: ExtensionMessage): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}

export function sendTabMessage(tabId: number, message: ExtensionMessage): Promise<unknown> {
  return chrome.tabs.sendMessage(tabId, message);
}
