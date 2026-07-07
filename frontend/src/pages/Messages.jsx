import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { getConversations, getMessages, sendMessage } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import VerifiedBadge from '../components/common/VerifiedBadge';

const POLL_INTERVAL = 5000;

const Messages = () => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [otherUser, setOtherUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const fetchConversations = useCallback(async () => {
    try {
      const { data } = await getConversations();
      setConversations(data);
    } catch {
      // polling — stay quiet
    } finally {
      setLoadingConvos(false);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!conversationId) return;
    try {
      const { data } = await getMessages(conversationId);
      setOtherUser(data.otherUser);
      setMessages(data.messages);
    } catch (error) {
      if (error.response?.status === 404 || error.response?.status === 403) {
        toast.error('Conversation not found');
        navigate('/messages');
      }
    } finally {
      setLoadingMessages(false);
    }
  }, [conversationId, navigate]);

  // Poll conversations + active chat
  useEffect(() => {
    fetchConversations();
    const timer = setInterval(fetchConversations, POLL_INTERVAL * 2);
    return () => clearInterval(timer);
  }, [fetchConversations]);

  useEffect(() => {
    if (!conversationId) {
      setOtherUser(null);
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    fetchMessages();
    const timer = setInterval(fetchMessages, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [conversationId, fetchMessages]);

  // Auto-scroll on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending) return;

    setSending(true);
    setText('');
    try {
      const { data } = await sendMessage(conversationId, content);
      setMessages((prev) => [...prev, data]);
      fetchConversations();
    } catch (error) {
      setText(content);
      toast.error(error.response?.data?.error || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const ConversationList = () => (
    <div className={`${conversationId ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 lg:w-96 border-r border-gray-200 dark:border-dark-700 flex-shrink-0`}>
      <div className="sticky top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-4 py-3 border-b border-gray-200 dark:border-dark-700 z-10">
        <h1 className="text-xl font-extrabold text-gray-900 dark:text-white">Messages</h1>
      </div>

      {loadingConvos ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
        </div>
      ) : conversations.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white mb-2">
            Welcome to your inbox!
          </h2>
          <p className="text-gray-500 mb-4">
            Open a creator's profile and tap the message icon to start a conversation.
          </p>
        </div>
      ) : (
        <div className="overflow-y-auto flex-1">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate(`/messages/${c.id}`)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-dark-800 ${
                c.id === conversationId ? 'bg-gray-100 dark:bg-dark-800 border-r-2 border-primary-500' : ''
              }`}
            >
              <img
                src={c.otherUser?.profile_image_url || `https://ui-avatars.com/api/?name=${c.otherUser?.username || 'User'}&background=random`}
                alt=""
                className="w-12 h-12 rounded-full object-cover flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                    {c.otherUser?.display_name || c.otherUser?.username}
                    {c.otherUser?.verified && <VerifiedBadge size="sm" />}
                  </p>
                  {c.lastMessageAt && (
                    <span className="text-xs text-gray-500 flex-shrink-0">
                      {formatDistanceToNow(new Date(c.lastMessageAt))}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm truncate ${c.unreadCount > 0 ? 'font-bold text-gray-900 dark:text-white' : 'text-gray-500'}`}>
                    {c.lastMessage || 'Start the conversation'}
                  </p>
                  {c.unreadCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 bg-primary-600 text-white text-xs font-bold rounded-full flex items-center justify-center flex-shrink-0">
                      {c.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const ChatWindow = () => {
    if (!conversationId) {
      return (
        <div className="hidden md:flex flex-1 items-center justify-center">
          <div className="text-center px-6">
            <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white mb-2">
              Select a message
            </h2>
            <p className="text-gray-500">Choose a conversation or start a new one from a profile.</p>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col flex-1 min-w-0 h-[calc(100vh-120px)] md:h-screen">
        {/* Chat header */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-200 dark:border-dark-700 bg-white/90 dark:bg-black/90 backdrop-blur sticky top-0 z-10">
          <button
            onClick={() => navigate('/messages')}
            className="md:hidden p-1 rounded-full hover:bg-gray-100 dark:hover:bg-dark-800"
          >
            <svg className="w-5 h-5 text-gray-900 dark:text-white" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          {otherUser && (
            <button
              onClick={() => navigate(`/profile/${otherUser.wallet_address || otherUser.id}`)}
              className="flex items-center gap-3 min-w-0"
            >
              <img
                src={otherUser.profile_image_url || `https://ui-avatars.com/api/?name=${otherUser.username || 'User'}&background=random`}
                alt=""
                className="w-9 h-9 rounded-full object-cover"
              />
              <div className="text-left min-w-0">
                <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                  {otherUser.display_name || otherUser.username}
                  {otherUser.verified && <VerifiedBadge size="sm" />}
                </p>
                <p className="text-xs text-gray-500 truncate">@{otherUser.username}</p>
              </div>
            </button>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
          {loadingMessages ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
            </div>
          ) : messages.length === 0 ? (
            <p className="text-center text-gray-500 py-12">
              No messages yet. Say hello! 👋
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.sender_id === user?.id;
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] px-4 py-2.5 text-[15px] break-words ${
                      mine
                        ? 'bg-primary-600 text-white rounded-2xl rounded-br-sm'
                        : 'bg-gray-100 dark:bg-dark-800 text-gray-900 dark:text-white rounded-2xl rounded-bl-sm'
                    }`}
                  >
                    <p>{m.content}</p>
                    <p className={`text-[11px] mt-1 ${mine ? 'text-primary-100' : 'text-gray-500'}`}>
                      {formatDistanceToNow(new Date(m.created_at))} ago
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 px-4 py-3 border-t border-gray-200 dark:border-dark-700 bg-white dark:bg-black"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Start a new message"
            className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-dark-800 rounded-full text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="p-2.5 bg-primary-600 text-white rounded-full hover:bg-primary-700 disabled:opacity-40 transition-colors"
            aria-label="Send message"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
          </button>
        </form>
      </div>
    );
  };

  return (
    <div className="flex h-full">
      {ConversationList()}
      {ChatWindow()}
    </div>
  );
};

export default Messages;
