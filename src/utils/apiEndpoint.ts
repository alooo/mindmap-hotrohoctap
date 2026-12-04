const NETLIFY_CHAT_API = 'https://mindmap-hotrohoctap.netlify.app/api/chat';

export function getChatApiUrl(): string {
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
    return NETLIFY_CHAT_API;
  }
  return '/api/chat';
}
