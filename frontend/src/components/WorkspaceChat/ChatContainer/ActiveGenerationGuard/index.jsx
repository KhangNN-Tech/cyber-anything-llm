/**
 * Previously blocked in-app navigation while a response was generating.
 * Active chat streams and @agent WebSockets are now managed in
 * `@/utils/chat/backgroundStreams` so they continue running in the background
 * when the user switches to another thread or workspace.
 */
export default function ActiveGenerationGuard() {
  return null;
}
