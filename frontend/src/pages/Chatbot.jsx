import React, { useState, useRef, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Bot, Send, User } from 'lucide-react';
import api from '../api';

function guestAnswer(question) {
  if (/\b(service|mechanic|rto|locator|wash|nearby)\b/i.test(question)) return 'Open Locator, choose a service and enter an area or PIN code. Select Search Google Maps to see nearby places.';
  if (/\b(payments?|expenses?|challans?|spending)\b/i.test(question)) return 'Open Payments and choose Add Payment. Try a completed expense to see the spending charts update.';
  if (/\b(budget|buy|recommend\w*|compare|match|new car)\b/i.test(question)) return 'Open AI match to choose your budget, seating and fuel. Select up to three cars to compare prices and monthly payments.';
  if (/\b(insurance|policy|rc|registration|puc|documents?|reminders?|renew\w*|expiry)\b/i.test(question)) return 'Open Documents and select a car. Choose Edit date to change an expiry or Remind me to add a reminder to the dashboard.';
  if (/\b(garage|add|vehicles?|cars?)\b/i.test(question)) return 'In My cars, choose Register Vehicle and enter sample details. You can then select that vehicle in Documents and Payments.';
  return 'I can show you around the sample garage. Try asking “How do I set a reminder?” or “How can I compare cars?”';
}

const Chatbot = () => {
  const { isGuest } = useOutletContext();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { sender: 'bot', text: isGuest
      ? 'Try the IntelliBot demo with built-in answers. Ask me how to set a reminder, track expenses or compare cars.'
      : "I'm your IntelliCar assistant. I can help you with document renewals, finding RTOs/service centers, or getting car recommendations. How can I help today?" }
  ]);
  const [loading, setLoading] = useState(false);
  const [threadId, setThreadId] = useState(null);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    const list = messagesEndRef.current?.parentElement;
    if (list) list.scrollTop = list.scrollHeight;
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (loading || !input.trim()) return;

    const userMsg = input;
    setMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setInput('');
    if (isGuest) {
      setMessages(prev => [...prev, { sender: 'bot', text: guestAnswer(userMsg) }]);
      return;
    }
    setLoading(true);

    try {
      const res = await api.post('/chat', { message: userMsg, threadId });
      const data = res.data;
      
      if (data.success) {
          if (!threadId) setThreadId(data.threadId);
          setMessages(prev => [...prev, { sender: 'bot', text: data.response }]);
      } else {
          setMessages(prev => [...prev, { sender: 'bot', text: "Error: " + data.error }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { sender: 'bot', text: err.response?.data?.error || "Could not reach IntelliBot. Please try again." }]);
    } finally {
       setLoading(false);
    }
  };

  return (
    <div className="chat-page w-full p-6 md:p-12 max-w-4xl mx-auto min-h-[360px] flex-1 flex flex-col">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-surface-container-high">
        <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
          <Bot size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-heading font-bold text-white">IntelliBot</h1>
          <p className="text-xs text-secondary tracking-widest uppercase">Car assistant</p>
        </div>
      </div>

      <div className="flex-grow glass-card p-6 overflow-y-auto mb-6 flex flex-col gap-4 border border-outline-variant/10">
        {messages.map((msg, i) => (
          <div key={i} className={`flex w-full ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[75%] rounded-2xl p-4 flex gap-3 ${msg.sender === 'user' ? 'bg-primary-gradient text-black rounded-br-none' : 'bg-surface-container-highest text-gray-200 border border-outline-variant/10 rounded-bl-none'}`}>
              <div className="shrink-0 mt-0.5">
                {msg.sender === 'user' ? <User size={16} /> : <Bot size={16} className="text-primary" />}
              </div>
              <p className="text-sm leading-relaxed break-words min-w-0">{msg.text}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex w-full justify-start">
             <div className="bg-surface-container-highest py-3 px-5 rounded-2xl rounded-bl-none flex gap-2 items-center">
               <div className="w-2 h-2 rounded-full bg-primary animate-bounce"></div>
               <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{animationDelay: '100ms'}}></div>
               <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{animationDelay: '200ms'}}></div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className="relative mt-auto">
        <input 
          maxLength={4000} aria-label="Your question"
          type="text" 
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask a question..."
          className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-full py-4 pl-6 pr-16 text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors focus:ring-1 focus:ring-primary shadow-glow"
        />
        <button aria-label="Send" type="submit" disabled={loading} className="absolute right-2 top-2 p-2 rounded-full bg-primary text-surface-lowest hover:bg-primary-container transition-colors disabled:opacity-50">
          <Send size={20} />
        </button>
      </form>
    </div>
  );
};

export default Chatbot;
