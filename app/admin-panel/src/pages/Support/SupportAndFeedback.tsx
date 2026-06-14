import React, { useState, useEffect } from 'react';
import { MessageSquare, Star, Ticket, Send, CheckCircle, Clock, User, XCircle, Search, Loader2 } from 'lucide-react';
import { api } from '../../api/apiClient';

// --- Types matching your database ---
interface Feedback {
  id: number;
  rating?: number; // Depending on your DB schema
  comment: string;
  created_at: string;
  user_email: string;
  user_name: string;
  is_reviewed: number | boolean;
}

interface Ticket {
  id: number;
  subject: string;
  status: string; // e.g., 'open', 'in_progress', 'resolved'
  updated_at: string;
  user_email: string;
  user_name: string;
}

interface TicketMessage {
  id: number;
  sender: 'user' | 'support_agent';
  message: string;
  created_at: string;
}

interface TicketDetail extends Ticket {
  messages: TicketMessage[];
}

export const SupportAndFeedback: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tickets' | 'feedback'>('tickets');
  
  // Data States
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Selected Ticket States
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState<TicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  
  // Form States
  const [replyText, setReplyText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSending, setIsSending] = useState(false);

  // --- Data Fetching ---
  const fetchTickets = async () => {
    try {
      const res = await api.support.getTickets();
      if (res.success) setTickets(res.data);
    } catch (err) {
      console.error("Failed to fetch tickets", err);
    }
  };

  const fetchFeedback = async () => {
    try {
      const res = await api.support.getFeedback();
      if (res.success) setFeedbacks(res.data);
    } catch (err) {
      console.error("Failed to fetch feedback", err);
    }
  };

  useEffect(() => {
    setLoading(true);
    if (activeTab === 'tickets') {
      fetchTickets().then(() => setLoading(false));
    } else {
      fetchFeedback().then(() => setLoading(false));
    }
  }, [activeTab]);

  // Fetch individual ticket conversation when clicked
  useEffect(() => {
    if (!selectedTicketId) {
      setSelectedTicketDetail(null);
      return;
    }
    const fetchTicketDetails = async () => {
      setDetailLoading(true);
      try {
        const res = await api.support.getTicketDetails(selectedTicketId);
        if (res.success) setSelectedTicketDetail(res.data);
      } catch (err) {
        console.error("Failed to fetch ticket details", err);
      } finally {
        setDetailLoading(false);
      }
    };
    fetchTicketDetails();
  }, [selectedTicketId]);

  // --- Actions ---
  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedTicketId || !selectedTicketDetail) return;
    
    setIsSending(true);
    try {
      // Keep current status unless it's new/open, then move to in_progress
      const nextStatus = selectedTicketDetail.status === 'resolved' ? 'resolved' : 'in_progress';
      await api.support.replyToTicket(selectedTicketId, replyText.trim(), nextStatus);
      
      // Refresh details to show new message
      const res = await api.support.getTicketDetails(selectedTicketId);
      if (res.success) setSelectedTicketDetail(res.data);
      setReplyText('');
      fetchTickets(); // Refresh list to update 'updated_at'
    } catch (err) {
      console.error("Failed to send reply", err);
    } finally {
      setIsSending(false);
    }
  };

  const toggleTicketStatus = async (ticketId: number, currentStatus: string) => {
    const isResolved = currentStatus === 'resolved' || currentStatus === 'closed';
    const newStatus = isResolved ? 'open' : 'resolved';
    const systemMessage = isResolved ? "Admin reopened this ticket." : "Admin marked this ticket as resolved.";
    
    try {
      await api.support.replyToTicket(ticketId, systemMessage, newStatus);
      fetchTickets(); // refresh list
      if (selectedTicketId === ticketId) {
        const res = await api.support.getTicketDetails(ticketId);
        if (res.success) setSelectedTicketDetail(res.data);
      }
    } catch (err) {
      console.error("Failed to toggle status", err);
    }
  };

  const handleMarkReviewed = async (feedbackId: number) => {
    try {
      await api.support.markFeedbackReviewed(feedbackId);
      fetchFeedback(); // Refresh the grid
    } catch (err) {
      console.error("Failed to review feedback", err);
    }
  };

  const filteredTickets = tickets.filter(t => 
    t.subject?.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.user_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.user_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 p-8 max-w-7xl mx-auto h-[calc(100vh-2rem)] flex flex-col">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Support & Feedback</h2>
          <p className="text-sm text-slate-400 mt-1">Manage user requests and reviews</p>
        </div>
        <div className="flex bg-[#131825] p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => { setActiveTab('tickets'); setSelectedTicketId(null); }}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'tickets' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <Ticket size={16} /> Support Tickets
          </button>
          <button
            onClick={() => setActiveTab('feedback')}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'feedback' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <Star size={16} /> User Feedback
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="animate-spin text-blue-500" size={48} />
        </div>
      ) : activeTab === 'tickets' ? (
        <div className="flex-1 flex gap-6 overflow-hidden">
          
          {/* Ticket List Pane */}
          <div className="w-1/3 flex flex-col bg-[#131825] border border-slate-800 rounded-xl overflow-hidden min-w-[320px]">
            <div className="p-4 border-b border-slate-800">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                <input 
                  type="text" 
                  placeholder="Search subject or user..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto w-full">
              {filteredTickets.length > 0 ? (
                filteredTickets.map(ticket => {
                  const isResolved = ticket.status === 'resolved' || ticket.status === 'closed';
                  return (
                    <button
                      key={ticket.id}
                      onClick={() => setSelectedTicketId(ticket.id)}
                      className={`w-full text-left p-4 border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors flex flex-col gap-2
                        ${selectedTicketId === ticket.id ? 'bg-slate-800/50 border-l-2 border-l-blue-500' : ''}
                      `}
                    >
                      <div className="flex justify-between items-start w-full gap-2">
                        <span className="font-medium text-sm text-white truncate flex-1">{ticket.subject}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-bold ${
                          isResolved ? 'bg-slate-800 text-slate-400 border border-slate-700' : 'bg-green-500/10 text-green-400 border border-green-500/20'
                        }`}>
                          {ticket.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center w-full text-xs text-slate-500">
                        <span className="truncate">{ticket.user_name || ticket.user_email}</span>
                        <span className="whitespace-nowrap">{new Date(ticket.updated_at).toLocaleDateString()}</span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-8 text-center text-slate-500">No tickets found.</div>
              )}
            </div>
          </div>

          {/* Ticket Detail & Chat Pane */}
          <div className="flex-1 flex flex-col bg-[#131825] border border-slate-800 rounded-xl overflow-hidden">
            {detailLoading ? (
              <div className="flex-1 flex items-center justify-center">
                 <Loader2 className="animate-spin text-slate-500" size={32} />
              </div>
            ) : selectedTicketDetail ? (
              <>
                {/* Header */}
                <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-lg text-white">{selectedTicketDetail.subject}</h3>
                    <p className="text-xs text-slate-400 flex items-center gap-2 mt-1">
                       <User size={14} /> {selectedTicketDetail.user_name} ({selectedTicketDetail.user_email})
                       <span className="mx-1">•</span>
                       <Clock size={14} /> {new Date(selectedTicketDetail.updated_at).toLocaleString()}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleTicketStatus(selectedTicketDetail.id, selectedTicketDetail.status)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      selectedTicketDetail.status === 'resolved' || selectedTicketDetail.status === 'closed'
                        ? 'bg-green-500/10 text-green-400 hover:bg-green-500/20 border border-green-500/20'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-600'
                    }`}
                  >
                    {selectedTicketDetail.status === 'resolved' || selectedTicketDetail.status === 'closed' 
                      ? <><CheckCircle size={16} /> Reopen Ticket</> 
                      : <><XCircle size={16} /> Mark Resolved</>
                    }
                  </button>
                </div>

                {/* Chat History */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950/30">
                  {selectedTicketDetail.messages.map((msg) => {
                    const isAdmin = msg.sender === 'support_agent';
                    return (
                      <div key={msg.id} className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] rounded-2xl p-4 ${
                          isAdmin 
                            ? 'bg-blue-600/20 text-blue-100 rounded-tr-sm border border-blue-500/20' 
                            : 'bg-slate-800 text-slate-200 rounded-tl-sm border border-slate-700'
                        }`}>
                          <div className="flex justify-between items-end gap-6 mb-2">
                            <span className="text-xs font-semibold opacity-75">
                              {isAdmin ? 'Admin Support' : selectedTicketDetail.user_name}
                            </span>
                            <span className="text-[10px] opacity-50">
                              {new Date(msg.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                        </div>
                      </div>
                    );
                  })}
                  {selectedTicketDetail.messages.length === 0 && (
                    <div className="text-center text-slate-500 mt-10 text-sm">No messages yet.</div>
                  )}
                </div>

                {/* Reply Form */}
                <div className="p-4 bg-slate-900 border-t border-slate-800">
                  <form onSubmit={handleSendReply} className="flex gap-3">
                    <textarea 
                      placeholder="Type your reply to the user..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-blue-500 resize-none"
                      rows={2}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendReply(e);
                        }
                      }}
                    />
                    <button 
                      type="submit"
                      disabled={!replyText.trim() || isSending}
                      className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-lg px-6 flex items-center justify-center transition-colors"
                    >
                      {isSending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                <MessageSquare size={48} className="mb-4 opacity-20" />
                <p>Select a ticket to view the conversation</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Feedback Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto pb-4">
          {feedbacks.map(feedback => (
            <div key={feedback.id} className="bg-[#131825] border border-slate-800 rounded-xl p-5 flex flex-col">
              <div className="flex justify-between items-start mb-3">
                <div className="flex gap-1 text-yellow-400">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} fill={i < (feedback.rating || 5) ? 'currentColor' : 'transparent'} className={i < (feedback.rating || 5) ? '' : 'text-slate-700'} />
                  ))}
                </div>
                <span className="text-[10px] text-slate-500">{new Date(feedback.created_at).toLocaleDateString()}</span>
              </div>
              <p className="text-sm text-slate-200 mb-4 flex-1 italic">"{feedback.comment}"</p>
              
              <div className="flex items-center justify-between pt-3 border-t border-slate-800/50">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <User size={14} />
                  <span className="truncate max-w-[120px]">{feedback.user_name || feedback.user_email}</span>
                </div>
                {!feedback.is_reviewed ? (
                  <button 
                    onClick={() => handleMarkReviewed(feedback.id)}
                    className="text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-1 rounded hover:bg-blue-500/20 transition-colors"
                  >
                    Mark Reviewed
                  </button>
                ) : (
                  <span className="text-[10px] text-slate-500 flex items-center gap-1">
                    <CheckCircle size={10} /> Reviewed
                  </span>
                )}
              </div>
            </div>
          ))}
          {feedbacks.length === 0 && (
             <div className="col-span-full py-12 text-center text-slate-500 bg-[#131825] border border-slate-800 rounded-xl">
                <Star size={48} className="mx-auto mb-4 opacity-20" />
                <p>No feedback received yet.</p>
             </div>
          )}
        </div>
      )}
    </div>
  );
};