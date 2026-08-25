import React, { useState } from 'react';

const SUGGESTIONS = [
  { label: 'Latest AI News', query: 'What is the latest AI news?' },
  { label: 'Explain AI', query: 'What is artificial intelligence?' },
  { label: 'Tech', query: 'Who is the current CEO of Apple?' }
];

export default function App() {
  const [question, setQuestion] = useState('');
  const [chatQuestion, setChatQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Thinking...');
  const [error, setError] = useState('');

  // Keywords that suggest web search is needed
  const searchKeywords = [
    'news', 'current', 'latest', 'today', 'weather', 'ceo of', 
    'who is', 'president of', 'winner of', 'sports', 'stock', 
    'price of', 'recent', 'newest'
  ];

  const handleAsk = async (queryText) => {
    if (!queryText.trim()) return;

    setLoading(true);
    setError('');
    setAnswer('');
    setSources([]);
    setChatQuestion(queryText);

    // Determine loading state message based on the query keywords
    const requiresSearch = searchKeywords.some(kw => 
      queryText.toLowerCase().includes(kw)
    );
    setStatusMessage(requiresSearch ? 'Searching...' : 'Thinking...');

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: queryText }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Server error');
      }

      const data = await res.json();
      setAnswer(data.answer);
      setSources(data.sources || []);
    } catch (err) {
      console.error('Error fetching answer:', err);
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleAsk(question);
    setQuestion('');
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Safe basic markdown formatter to prevent XSS and style output
  const formatAnswer = (text) => {
    if (!text) return null;

    // Escape HTML to protect against untrusted web inputs
    let escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

    // Format code blocks ```code```
    escaped = escaped.replace(/```([\s\S]+?)```/g, (_, code) => {
      return `<pre><code>${code.trim()}</code></pre>`;
    });

    // Format inline code `code`
    escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Format bold **text**
    escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    return (
      <div 
        className="chat-content" 
        dangerouslySetInnerHTML={{ __html: escaped }} 
      />
    );
  };

  const showInitialState = !chatQuestion && !loading && !error;

  return (
    <div className="app-container">
      <header className="header-section">
        <h1 className="title">Aurintai</h1>
        {showInitialState && <p className="subtitle">Ask anything.</p>}
      </header>

      {/* Conversation Results */}
      {(chatQuestion || loading || error) && (
        <div className="chat-container">
          {/* User Question */}
          {chatQuestion && (
            <div className="chat-bubble">
              <div className="sender-label user">User</div>
              <div className="chat-content">{chatQuestion}</div>
            </div>
          )}

          {/* Error Banner */}
          {error && <div className="error-banner">{error}</div>}

          {/* Thinking / Searching loading state */}
          {loading && (
            <div className="status-indicator">
              <div className="spinner"></div>
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Gemini Answer */}
          {answer && (
            <div className="chat-bubble">
              <div className="sender-label">Aurintai</div>
              {formatAnswer(answer)}
            </div>
          )}

          {/* Sources Section */}
          {answer && sources.length > 0 && (
            <div className="sources-container">
              <div className="sources-title">Sources</div>
              <div className="sources-list">
                {sources.map((source, index) => (
                  <div key={index} className="source-item">
                    <span className="source-number">{index + 1}</span>
                    <a href={source.uri} target="_blank" rel="noopener noreferrer">
                      {source.title}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Form Input */}
      <form onSubmit={handleSubmit} className="form-container">
        <div className="input-wrapper">
          <input
            type="text"
            className="search-input"
            placeholder={chatQuestion ? "Ask another question..." : "Ask anything..."}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyPress}
            disabled={loading}
            required
            autoFocus
          />
          <button 
            type="submit" 
            className="send-button"
            disabled={loading || !question.trim()}
            aria-label="Send"
          >
            ➤
          </button>
        </div>
      </form>

      {/* Suggested chips */}
      {showInitialState && (
        <div className="suggestions-container">
          {SUGGESTIONS.map((s, i) => (
            <button
              key={i}
              type="button"
              className="suggestion-chip"
              onClick={() => handleAsk(s.query)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      <footer className="footer">
        Powered by Gemini &amp; Google Search Grounding
      </footer>
    </div>
  );
}
