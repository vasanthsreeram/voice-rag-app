# Voice RAG Assistant 🎤📚

A sophisticated voice-powered RAG (Retrieval-Augmented Generation) application that combines Google's Gemini Live API with local document storage. Upload documents and ask questions using natural voice conversation.

## ✨ Features

- **Voice Interaction**: Speak naturally with Google's Gemini AI to ask questions
- **Document Upload**: Support for TXT, PDF, JSON, CSV, Markdown, and HTML files
- **Local Knowledge Base**: Documents stored locally with embeddings for fast retrieval
- **Real-time Search**: Semantic search through uploaded documents
- **Live Audio Processing**: Real-time voice recording and AI responses
- **Modern UI**: Beautiful, responsive design with glassmorphism effects
- **Cross-platform**: Works on desktop and mobile browsers

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm/yarn
- Google Gemini API key (free at [Google AI Studio](https://aistudio.google.com/app/apikey))
- Modern browser with microphone access
- HTTPS connection (required for microphone access)

### Installation

1. **Clone and install dependencies:**
```bash
npm install
```

2. **Set up your API key:**
```bash
# Option 1: Set in localStorage (recommended for development)
# Open browser console and run:
localStorage.setItem('GEMINI_API_KEY', 'your_actual_api_key_here')

# Option 2: Create .env.local file
echo "GEMINI_API_KEY=your_actual_api_key_here" > .env.local
```

3. **Start the development server:**
```bash
npm run dev
```

4. **Open your browser:**
   - Navigate to `https://localhost:5173` (HTTPS required for microphone)
   - Allow microphone access when prompted

## 🎮 Usage

1. **Upload Documents**: Click "Upload Documents" and select your files
2. **Start Recording**: Click the red record button and speak your question
3. **Get Answers**: The AI will search through your documents and provide relevant answers
4. **Continue Conversation**: Ask follow-up questions naturally

### Supported File Types
- **Text files** (.txt, .md, .html)
- **Data files** (.json, .csv)
- **PDF files** (.pdf) - basic text extraction
- **Markdown** (.md)

### Voice Commands Examples
- *"What does the document say about machine learning?"*
- *"Summarize the key points from the uploaded files"*
- *"Find information about project deadlines"*
- *"What are the main topics covered in the documents?"*

## 📁 Project Structure

```
voice-rag-app/
├── index.tsx              # Main application component
├── rag-service.ts         # RAG service for document management
├── document-processor.ts  # Document processing and text extraction
├── analyser.ts           # Audio frequency analysis
├── utils.ts              # Audio encoding/decoding utilities
├── index.html            # Entry point with import maps
├── index.css             # Styling
├── vite.config.ts        # Vite configuration
├── tsconfig.json         # TypeScript configuration
└── package.json          # Dependencies and scripts
```

## 🔧 Configuration

### Environment Variables

**Option 1: localStorage (Development)**
```javascript
localStorage.setItem('GEMINI_API_KEY', 'your_gemini_api_key_here');
```

**Option 2: .env.local file**
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### API Rate Limits

**Free Tier Limits:**
- Live API: 3 concurrent sessions, 1M tokens per minute
- Audio Dialog Model: 1 session, 25K tokens per minute, 5 requests per day

**Paid Tier Benefits:**
- 50 concurrent sessions
- 4M tokens per minute
- Higher rate limits

## 🎨 Customization

### Adding New File Types

Edit the `validateFile` method in `document-processor.ts`:

```typescript
validateFile(file: File): boolean {
  const allowedTypes = [
    'text/plain',
    'text/csv',
    'application/json',
    'application/pdf',
    'text/markdown',
    'text/html',
    'your/new/type'  // Add new types here
  ];
  
  return allowedTypes.some(type => file.type.includes(type.split('/')[1]));
}
```

### Modifying Embeddings

The current implementation uses a simple hash-based embedding. For production, replace the `generateEmbedding` method in `rag-service.ts` with a proper embedding model:

```typescript
private async generateEmbedding(text: string): Promise<number[]> {
  // Replace with OpenAI embeddings or other embedding service
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      input: text,
      model: 'text-embedding-ada-002'
    })
  });
  
  const data = await response.json();
  return data.data[0].embedding;
}
```

## 🛠️ Development

### Available Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run preview  # Preview production build
```

### Technology Stack

- **Frontend**: TypeScript, Lit Web Components
- **AI**: Google Gemini Live API
- **Audio**: Web Audio API
- **Storage**: LocalStorage (can be extended to use ChromaDB or other databases)
- **Build Tool**: Vite
- **Styling**: CSS3 with modern features

## 🔍 Troubleshooting

### Common Issues

**"API Key not found" Error:**
- Set your API key in localStorage: `localStorage.setItem('GEMINI_API_KEY', 'your_key')`
- Or create a `.env.local` file with your key
- Restart the development server

**Microphone Access Denied:**
- Use HTTPS (required for microphone access)
- Check browser permissions for microphone
- Ensure no other apps are using the microphone

**Rate Limit Errors:**
- Wait a few minutes before retrying
- Consider upgrading to paid Google AI tier
- Check console for detailed rate limit information

**Audio Not Working:**
- Verify microphone is connected and working
- Check browser audio permissions
- Ensure speakers/headphones are connected

**Document Upload Issues:**
- Check file type is supported
- Ensure file is not corrupted
- Try smaller files first

### Debug Mode

Enable detailed logging by opening browser console:
- All API calls and responses are logged
- Audio processing events are tracked
- Document processing information available

## 📝 License

Apache 2.0 License - see LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

- Check browser console for detailed error messages
- Verify API key is correct and has proper permissions
- Ensure microphone permissions are granted
- Test with different browsers if issues persist

---

**Happy Document Q&A! 🎓** Transform your document interaction with voice-powered AI search and retrieval. 