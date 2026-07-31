import { ChatPage } from './pages/ChatPage';

/**
 * 顶层: 始终渲染 ChatPage, 登录态由 ChatPage 内部控制 LoginModal。
 * 不做整页切换, 避免登录前后状态丢失。
 */
export default function App(): JSX.Element {
  return <ChatPage />;
}
