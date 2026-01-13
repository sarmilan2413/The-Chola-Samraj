import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User } from 'lucide-react';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
}

interface ChatbotProps {
  isOpen: boolean;
  onToggle: () => void;
}

export const Chatbot: React.FC<ChatbotProps> = ({ isOpen, onToggle }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: 'Hello! Welcome to Chola Samraj! 👑 I\'m here to help you with menu recommendations, offers, and any questions you might have. How can I assist you today?',
      sender: 'bot',
      timestamp: new Date(),
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const getBotResponse = (userMessage: string): string => {
    const message = userMessage.toLowerCase();
    
    // Menu recommendations
    if (message.includes('recommend') || message.includes('suggest') || message.includes('popular')) {
      return 'I recommend our signature dishes! 🍛 Try our Royal Chicken Biryani (LKR 450) - it\'s our most popular dish, or the Butter Chicken (LKR 380) for a creamy delight. For vegetarians, our Paneer Tikka Masala (LKR 320) is exceptional!';
    }
    
    // Offers and discounts
    if (message.includes('offer') || message.includes('discount') || message.includes('deal')) {
      return '🎉 Great news! We have amazing offers: \n• 20% off on your first order (use code WELCOME20)\n• Buy 2 Biryanis, get 1 free dessert\n• Family combo meals starting at LKR 999\n• Free delivery on orders above LKR 500';
    }
    
    // Menu items
    if (message.includes('menu') || message.includes('food') || message.includes('dish')) {
      return 'Our menu features authentic South Indian cuisine! 🍽️ We have:\n• Biryanis & Rice dishes\n• Curries & Gravies\n• Tandoor specialties\n• Vegetarian delights\n• Traditional desserts\n\nWould you like recommendations for any specific category?';
    }
    
    // Pricing
    if (message.includes('price') || message.includes('cost') || message.includes('expensive')) {
      return 'Our dishes are reasonably priced! 💰 Main courses range from LKR 250-LKR 500, Biryanis LKR 350-LKR 450, and appetizers LKR 150-LKR 300. We offer great value for authentic royal cuisine!';
    }
    
    // Delivery and timing
    if (message.includes('delivery') || message.includes('time') || message.includes('fast')) {
      return '🚚 We offer fast delivery! Average preparation time is 25-35 minutes, and delivery takes 20-30 minutes. Free delivery on orders above LKR 500. You can track your order in real-time!';
    }
    
    // Reservations
    if (message.includes('reservation') || message.includes('table') || message.includes('book')) {
      return '🪑 You can easily book a table! We\'re open 11:00 AM - 10:30 PM. I recommend booking in advance, especially for weekends. Would you like me to help you with the reservation process?';
    }
    
    // Location and contact
    if (message.includes('location') || message.includes('address') || message.includes('contact')) {
      return '📍 We\'re located at 123 Royal Street, Colombo, Sri Lanka. \n📞 Call us: +94 11 234 5678\n📧 Email: info@cholasamraj.lk\n\nWe\'re open daily from 11:00 AM to 10:30 PM!';
    }
    
    // Spicy food
    if (message.includes('spicy') || message.includes('mild') || message.includes('hot')) {
      return '🌶️ We can adjust spice levels! Our dishes range from mild to very spicy. Just mention your preference when ordering - mild, medium, or spicy. Our chefs will prepare it perfectly for your taste!';
    }
    
    // Vegetarian options
    if (message.includes('vegetarian') || message.includes('vegan') || message.includes('veg')) {
      return '🥬 We have excellent vegetarian options! Try our Paneer Tikka Masala, Dal Makhani, Vegetable Biryani, or Mixed Vegetable Curry. All are prepared with fresh ingredients and authentic spices!';
    }
    
    // Default response
    return 'I\'m here to help! You can ask me about:\n• Menu recommendations 🍛\n• Current offers & discounts 🎉\n• Pricing information 💰\n• Delivery times 🚚\n• Table reservations 🪑\n• Location & contact 📍\n\nWhat would you like to know?';
  };

  const handleSendMessage = async () => {
    if (!inputText.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputText,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsTyping(true);

    // Simulate bot thinking time
    setTimeout(() => {
      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: getBotResponse(inputText),
        sender: 'bot',
        timestamp: new Date(),
      };
      
      setMessages(prev => [...prev, botResponse]);
      setIsTyping(false);
    }, 1000 + Math.random() * 1000);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={onToggle}
        className="fixed bottom-6 right-6 bg-chola-red hover:bg-red-700 text-white p-4 rounded-full shadow-lg transition-all duration-300 hover:scale-110 z-50"
      >
        <MessageCircle size={24} />
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 w-96 h-[500px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col z-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-chola-red to-red-700 text-white p-4 rounded-t-2xl flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-white/20 rounded-full p-2">
            <Bot size={20} />
          </div>
          <div>
            <h3 className="font-semibold">Chola Assistant</h3>
            <p className="text-xs opacity-90">Always here to help</p>
          </div>
        </div>
        <button
          onClick={onToggle}
          className="hover:bg-white/20 p-1 rounded-full transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] p-3 rounded-2xl ${
                message.sender === 'user'
                  ? 'bg-chola-red text-white rounded-br-md'
                  : 'bg-gray-100 text-gray-800 rounded-bl-md'
              }`}
            >
              <div className="flex items-start space-x-2">
                {message.sender === 'bot' && (
                  <Bot size={16} className="text-chola-red mt-1 flex-shrink-0" />
                )}
                <div>
                  <p className="text-sm whitespace-pre-line">{message.text}</p>
                  <p className={`text-xs mt-1 ${
                    message.sender === 'user' ? 'text-white/70' : 'text-gray-500'
                  }`}>
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                {message.sender === 'user' && (
                  <User size={16} className="text-white/70 mt-1 flex-shrink-0" />
                )}
              </div>
            </div>
          </div>
        ))}
        
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-gray-100 text-gray-800 p-3 rounded-2xl rounded-bl-md max-w-[80%]">
              <div className="flex items-center space-x-2">
                <Bot size={16} className="text-chola-red" />
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-200">
        <div className="flex space-x-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask me anything about our menu, offers..."
            className="flex-1 border border-gray-300 rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-chola-red focus:border-transparent text-sm"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputText.trim()}
            className="bg-chola-red hover:bg-red-700 disabled:bg-gray-300 text-white p-2 rounded-full transition-colors"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};