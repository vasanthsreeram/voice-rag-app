/* tslint:disable */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {GoogleGenAI, LiveServerMessage, Modality, Session, Type} from '@google/genai';
import {LitElement, css, html} from 'lit';
import {customElement, state} from 'lit/decorators.js';
import {createBlob, decode, decodeAudioData} from './utils';
import {ragService} from './rag-service';
import {documentProcessor} from './document-processor';

@customElement('voice-rag-app')
export class VoiceRAGApp extends LitElement {
  @state() isRecording = false;
  @state() status = '';
  @state() error = '';
  @state() chatHistory: Array<{role: 'user' | 'assistant', content: string, timestamp: string}> = [];
  @state() isUploading = false;
  @state() uploadStatus = '';
  @state() knowledgeBaseStats = { totalDocuments: 0, totalEmbeddings: 0, sources: [] as string[] };
  @state() showApiKeyInput = false;
  @state() apiKeyInput = '';

  private client!: GoogleGenAI;
  private session!: Session;
  private inputAudioContext = new (window.AudioContext ||
    (window as any).webkitAudioContext)({sampleRate: 16000});
  private outputAudioContext = new (window.AudioContext ||
    (window as any).webkitAudioContext)({sampleRate: 24000});
  @state() inputNode = this.inputAudioContext.createGain();
  @state() outputNode = this.outputAudioContext.createGain();
  private nextStartTime = 0;
  private mediaStream!: MediaStream;
  private sourceNode!: MediaStreamAudioSourceNode;
  private mediaRecorder!: MediaRecorder;
  private sources = new Set<AudioBufferSourceNode>();
  private audioProcessor: ScriptProcessorNode | null = null;

  // Rate limit tracking
  private rateLimitTracker = {
    requests: 0,
    tokens: 0,
    startTime: Date.now(),
    lastRequest: 0,
    consecutiveErrors: 0
  };

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100vh;
      position: relative;
      overflow: hidden;
    }

    .main-container {
      display: flex;
      flex-direction: column;
      height: 100vh;
      max-width: 1200px;
      margin: 0 auto;
      padding: 20px;
    }

    .header {
      text-align: center;
      margin-bottom: 20px;
      color: white;
    }

    .header h1 {
      margin: 0;
      font-size: 2.5rem;
      font-weight: bold;
      background: linear-gradient(45deg, #4CAF50, #2196F3);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }

    .header p {
      margin: 10px 0 0 0;
      opacity: 0.9;
      font-size: 1.1rem;
    }

    .content {
      display: flex;
      flex: 1;
      gap: 20px;
      overflow: hidden;
    }

    .sidebar {
      width: 300px;
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(15px);
      border-radius: 15px;
      padding: 20px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      overflow-y: auto;
    }

    .chat-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(15px);
      border-radius: 15px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      overflow: hidden;
    }

    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
    }

    .message {
      background: rgba(255, 255, 255, 0.1);
      padding: 15px;
      border-radius: 10px;
      margin-bottom: 15px;
      border-left: 4px solid #4CAF50;
      color: white;
    }

    .user-message {
      border-left-color: #2196F3;
      background: rgba(33, 150, 243, 0.1);
    }

    .assistant-message {
      border-left-color: #4CAF50;
      background: rgba(76, 175, 80, 0.1);
    }

    .message-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      font-size: 0.9rem;
      opacity: 0.8;
    }

    .message-content {
      line-height: 1.5;
    }

    .controls {
      display: flex;
      justify-content: center;
      gap: 10px;
      padding: 20px;
      background: rgba(0, 0, 0, 0.1);
    }

    .control-button {
      outline: none;
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: white;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.1);
      width: 64px;
      height: 64px;
      cursor: pointer;
      font-size: 24px;
      padding: 0;
      margin: 0;
      transition: all 0.3s ease;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .control-button:hover {
      background: rgba(255, 255, 255, 0.2);
      transform: scale(1.05);
    }

    .control-button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .control-button.recording {
      background: #ff4444 !important;
      animation: pulse 1.5s infinite;
    }

    @keyframes pulse {
      0% { transform: scale(1); }
      50% { transform: scale(1.1); }
      100% { transform: scale(1); }
    }

    .status {
      text-align: center;
      color: white;
      font-size: 14px;
      margin: 10px 0;
    }

    .error {
      color: #ff6b6b;
      font-weight: bold;
    }

    .file-upload {
      margin: 20px 0;
    }

    .file-upload input[type="file"] {
      display: none;
    }

    .file-upload label {
      background: #4CAF50;
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      cursor: pointer;
      display: inline-block;
      transition: background 0.3s ease;
      width: 100%;
      text-align: center;
      box-sizing: border-box;
    }

    .file-upload label:hover {
      background: #45a049;
    }

    .upload-status {
      margin-top: 10px;
      font-size: 14px;
      color: white;
    }

    .knowledge-base-info {
      background: rgba(255, 255, 255, 0.1);
      padding: 15px;
      border-radius: 10px;
      margin: 15px 0;
      text-align: center;
      color: white;
    }

    .knowledge-base-info h3 {
      margin: 0 0 10px 0;
      color: #4CAF50;
    }

    .knowledge-base-info p {
      margin: 5px 0;
      opacity: 0.9;
    }

    .clear-button {
      background: #f44336;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 12px;
      margin-top: 10px;
      transition: background 0.3s ease;
    }

    .clear-button:hover {
      background: #d32f2f;
    }

    .empty-state {
      text-align: center;
      color: white;
      opacity: 0.7;
      margin: 40px 20px;
    }

    .empty-state h3 {
      margin-bottom: 10px;
      color: #4CAF50;
    }

    @media (max-width: 768px) {
      .content {
        flex-direction: column;
      }

      .sidebar {
        width: 100%;
        order: 2;
      }

      .chat-area {
        order: 1;
        min-height: 400px;
      }

      .header h1 {
        font-size: 2rem;
      }
    }

    .api-key-setup {
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(15px);
      border-radius: 15px;
      padding: 30px;
      margin: 20px 0;
      border: 1px solid rgba(255, 255, 255, 0.2);
      text-align: center;
      color: white;
    }

    .api-key-setup h3 {
      margin: 0 0 15px 0;
      color: #4CAF50;
    }

    .api-key-setup p {
      margin: 0 0 20px 0;
      opacity: 0.9;
    }

    .api-key-setup a {
      color: #4CAF50;
      text-decoration: none;
    }

    .api-key-setup a:hover {
      text-decoration: underline;
    }

    .api-key-input {
      display: flex;
      gap: 10px;
      justify-content: center;
      align-items: center;
    }

    .api-key-input input {
      flex: 1;
      max-width: 400px;
      padding: 12px 15px;
      border: 1px solid rgba(255, 255, 255, 0.3);
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.1);
      color: white;
      font-size: 14px;
    }

    .api-key-input input::placeholder {
      color: rgba(255, 255, 255, 0.6);
    }

    .api-key-input button {
      padding: 12px 20px;
      background: #4CAF50;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-size: 14px;
      font-weight: 500;
      transition: background 0.3s ease;
    }

    .api-key-input button:hover {
      background: #45a049;
    }

    .error-message {
      background: rgba(244, 67, 54, 0.2);
      border: 1px solid rgba(244, 67, 54, 0.5);
      border-radius: 10px;
      padding: 15px;
      margin: 20px 0;
      color: #ffcdd2;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .error-message button {
      background: #f44336;
      color: white;
      border: none;
      border-radius: 6px;
      padding: 8px 15px;
      cursor: pointer;
      font-size: 12px;
      margin-left: 15px;
    }

    .error-message button:hover {
      background: #d32f2f;
    }

    .status-message {
      background: rgba(76, 175, 80, 0.2);
      border: 1px solid rgba(76, 175, 80, 0.5);
      border-radius: 10px;
      padding: 15px;
      margin: 20px 0;
      color: #c8e6c9;
      text-align: center;
    }
  `;

  constructor() {
    super();
    this.initClient();
    this.updateKnowledgeBaseStats();
  }

  private initAudio() {
    this.nextStartTime = this.outputAudioContext.currentTime;
    console.log('🔊 Audio contexts initialized');
    
    const resumeAudioContext = async () => {
      if (this.outputAudioContext.state === 'suspended') {
        try {
          await this.outputAudioContext.resume();
          console.log('🔊 Audio context resumed after user interaction');
        } catch (error) {
          console.error('❌ Failed to resume audio context:', error);
        }
      }
    };

    document.addEventListener('click', resumeAudioContext, { once: true });
    document.addEventListener('touchstart', resumeAudioContext, { once: true });
  }

  private async initClient() {
    this.initAudio();

    const apiKey = (window as any).GEMINI_API_KEY || 
                   localStorage.getItem('GEMINI_API_KEY');
    
    console.log('🔑 API Key check:', apiKey ? 'Found' : 'Missing');
    
    if (!apiKey) {
      this.updateError('API Key not found. Please set your Gemini API key below.');
      this.showApiKeyInput = true;
      return;
    }

    try {
      this.client = new GoogleGenAI({
        apiKey: apiKey,
      });

      this.outputNode.connect(this.outputAudioContext.destination);
      this.initSession();
    } catch (error) {
      console.error('❌ Error initializing GoogleGenAI client:', error);
      this.updateError('Failed to initialize AI client: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  }

  private async initSession() {
    const modelsToTry = [
      'gemini-2.0-flash-live-001',
      'gemini-2.5-flash-preview-native-audio-dialog',
      'gemini-2.5-flash-exp-native-audio-thinking-dialog'
    ];
    
    let currentModelIndex = 0;
    let model = modelsToTry[currentModelIndex];

    const tryNextModel = async (): Promise<boolean> => {
      try {
        console.log('🔄 Trying model:', model, `(${currentModelIndex + 1}/${modelsToTry.length})`);
        
        await this.outputAudioContext.resume();
        console.log('🔊 Output audio context resumed, state:', this.outputAudioContext.state);
        
        this.session = await this.client.live.connect({
          model: model,
          callbacks: {
            onopen: () => {
              console.log('✅ Session opened successfully with model:', model);
              this.updateStatus('Connected and ready! Ask me anything about your documents.');
              this.error = '';
              this.rateLimitTracker.consecutiveErrors = 0;
              this.rateLimitTracker.startTime = Date.now();
            },
            onmessage: async (message: LiveServerMessage) => {
              const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData;
              if (audio && audio.data) {
                console.log('🎵 Received audio data, size:', audio.data.length);
                
                try {
                  if (this.outputAudioContext.state === 'suspended') {
                    await this.outputAudioContext.resume();
                    console.log('🔊 Resumed suspended output context');
                  }

                  this.nextStartTime = Math.max(
                    this.nextStartTime,
                    this.outputAudioContext.currentTime,
                  );

                  const audioBuffer = await decodeAudioData(
                    decode(audio.data),
                    this.outputAudioContext,
                    24000,
                    1,
                  );
                  
                  console.log('🎵 Audio buffer created:', audioBuffer.length, 'samples');
                  
                  const source = this.outputAudioContext.createBufferSource();
                  source.buffer = audioBuffer;
                  source.connect(this.outputNode);
                  source.addEventListener('ended', () =>{
                    console.log('🎵 Audio playback ended');
                    this.sources.delete(source);
                  });

                  source.start(this.nextStartTime);
                  this.nextStartTime = this.nextStartTime + audioBuffer.duration;
                  this.sources.add(source);
                  
                  console.log('🎵 Started audio playback at time:', this.nextStartTime - audioBuffer.duration);
                } catch (audioError) {
                  console.error('❌ Error processing audio:', audioError);
                  this.updateError('Audio playback error: ' + (audioError as Error).message);
                }
              }

              const interrupted = message.serverContent?.interrupted;
              if(interrupted) {
                console.log('⛔ Audio interrupted, stopping sources');
                for(const source of this.sources.values()) {
                  source.stop();
                  this.sources.delete(source);
                }
                this.nextStartTime = 0;
              }
            },
            onerror: (e: ErrorEvent) => {
              console.error('🚨 Session error with model', model, ':', e);
              this.rateLimitTracker.consecutiveErrors++;
              
              if (e.message && (e.message.includes('429') || e.message.includes('rate limit') || e.message.includes('quota'))) {
                console.error('🚨 RATE LIMIT ERROR DETECTED');
                this.updateError('Rate limit exceeded. Wait a moment before trying again.');
              } else {
                if (currentModelIndex < modelsToTry.length - 1) {
                  currentModelIndex++;
                  model = modelsToTry[currentModelIndex];
                  console.log('🔄 Trying next model due to error:', model);
                  setTimeout(() => tryNextModel(), 1000);
                } else {
                  this.updateError('Session error with all models: ' + e.message);
                }
              }
            },
            onclose: (e: CloseEvent) => {
              console.log('🔌 Session closed:', e.code, e.reason);
              this.updateStatus('Session closed: ' + (e.reason || 'Unknown reason'));
              
              if (e.code !== 1000) {
                setTimeout(() => {
                  console.log('🔄 Auto-reconnecting...');
                  this.initSession();
                }, 2000);
              }
            },
          },
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {prebuiltVoiceConfig: {voiceName: 'Orus'}},
            },
            systemInstruction: {
              role: 'system',
              parts: [{ 
                text: `You are a helpful AI assistant that answers questions based on the knowledge base provided by the user. 

IMPORTANT GUIDELINES:
1. Always base your answers on the information provided in the knowledge base
2. If the knowledge base doesn't contain relevant information, clearly state that you don't have enough information to answer
3. Be concise but thorough in your responses
4. If you're unsure about something, say so rather than making assumptions
5. Use a friendly and helpful tone
6. When referencing information from the knowledge base, mention the source if available

Current knowledge base status: ${this.knowledgeBaseStats.totalDocuments} documents loaded.` 
              }]
            },
          },
        });
        
        console.log('✅ Session connection initiated with model:', model);
        return true;
      } catch (e) {
        console.error('❌ Failed to initialize session with model', model, ':', e);
        
        if (currentModelIndex < modelsToTry.length - 1) {
          currentModelIndex++;
          model = modelsToTry[currentModelIndex];
          console.log('🔄 Trying next model due to connection failure:', model);
          return await tryNextModel();
        } else {
          this.updateError('Failed to connect with any model: ' + (e instanceof Error ? e.message : 'Unknown error'));
          return false;
        }
      }
    };

    await tryNextModel();
  }

  private async startRecording() {
    if (this.isRecording) return;

    if (!this.session) {
      this.updateError('Session not available. Please check your API key and refresh the page.');
      return;
    }

    this.stopRecording();
    
    try {
      await this.inputAudioContext.resume();
      this.updateStatus('Requesting microphone access...');

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000
        },
        video: false,
      });

      this.updateStatus('Microphone access granted. Starting capture...');

      this.sourceNode = this.inputAudioContext.createMediaStreamSource(this.mediaStream);
      this.sourceNode.connect(this.inputNode);

      const bufferSize = 4096;
      this.audioProcessor = this.inputAudioContext.createScriptProcessor(bufferSize, 1, 1);
      
      this.audioProcessor.onaudioprocess = (audioProcessingEvent) => {
        if (!this.isRecording) {
          return;
        }

        if (!this.session) {
          console.warn('⚠️ Session not available during audio processing');
          return;
        }

        try {
          const inputBuffer = audioProcessingEvent.inputBuffer;
          const pcmData = inputBuffer.getChannelData(0);
          
          if (pcmData && pcmData.length > 0) {
            this.session.sendRealtimeInput({media: createBlob(pcmData)});
            this.trackRequest(50);
          }
        } catch (error) {
          console.warn('⚠️ WebSocket send failed (will retry):', error instanceof Error ? error.message : 'Unknown error');
        }
      };

      this.sourceNode.connect(this.audioProcessor);
      this.audioProcessor.connect(this.inputAudioContext.destination);

      this.isRecording = true;
      this.updateStatus('🔴 Recording... Ask me anything about your documents!');
    } catch (err) {
      console.error('❌ Error starting recording:', err);
      this.updateError(`Microphone error: ${(err as Error).message}`);
      this.stopRecording();
    }
  }

  private stopRecording() {
    this.updateStatus('Stopping recording...');
    this.isRecording = false;

    if (this.audioProcessor) {
      try {
        this.audioProcessor.disconnect();
      } catch (e) {
        console.warn('Error disconnecting audio processor:', e);
      }
      this.audioProcessor = null;
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch (e) {
        console.warn('Error disconnecting source node:', e);
      }
      this.sourceNode = undefined as any;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = undefined as any;
    }

    this.updateStatus('Recording stopped.');
  }

  private reset() {
    console.log('🔄 RESET called - stopping everything');
    
    this.isRecording = false;
    this.stopRecording();
    
    setTimeout(() => {
      if (this.session) {
        try {
          this.session.close();
        } catch (e) {
          console.warn('Session close error:', e);
        }
      }
      
      setTimeout(() => {
        this.initSession();
        this.updateStatus('Session cleared.');
      }, 200);
    }, 100);
  }

  private trackRequest(estimatedTokens: number = 100) {
    this.rateLimitTracker.requests++;
    this.rateLimitTracker.tokens += estimatedTokens;
    this.rateLimitTracker.lastRequest = Date.now();
    
    if (Date.now() - this.rateLimitTracker.startTime > 60 * 60 * 1000) {
      this.rateLimitTracker.requests = 1;
      this.rateLimitTracker.tokens = estimatedTokens;
      this.rateLimitTracker.startTime = Date.now();
    }
  }

  private updateStatus(msg: string) {
    this.status = msg;
  }

  private updateError(msg: string) {
    this.error = msg;
  }

  private updateKnowledgeBaseStats() {
    this.knowledgeBaseStats = ragService.getStats();
  }

  private async handleFileUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    
    if (!files || files.length === 0) return;

    this.isUploading = true;
    this.uploadStatus = 'Processing files...';

    try {
      const documents: any[] = [];
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        if (!documentProcessor.validateFile(file)) {
          this.uploadStatus = `Skipping ${file.name} - unsupported file type`;
          continue;
        }

        this.uploadStatus = `Processing ${file.name}...`;
        
        try {
          const doc = await documentProcessor.processFiles(files);
          documents.push(...doc);
        } catch (error) {
          console.error(`Failed to process ${file.name}:`, error);
          this.uploadStatus = `Failed to process ${file.name}`;
        }
      }

      if (documents.length > 0) {
        this.uploadStatus = 'Adding documents to knowledge base...';
        await ragService.addDocuments(documents);
        this.updateKnowledgeBaseStats();
        this.uploadStatus = `Successfully added ${documents.length} document(s) to knowledge base!`;
        
        // Add a system message to chat
        this.chatHistory.push({
          role: 'assistant',
          content: `I've added ${documents.length} document(s) to my knowledge base. I can now answer questions about this content.`,
          timestamp: new Date().toISOString()
        });
      } else {
        this.uploadStatus = 'No valid documents were processed.';
      }
    } catch (error) {
      console.error('Upload error:', error);
      this.uploadStatus = 'Error processing files: ' + (error as Error).message;
    } finally {
      this.isUploading = false;
      input.value = ''; // Clear the input
    }
  }

  private clearKnowledgeBase() {
    ragService.clear();
    this.updateKnowledgeBaseStats();
    this.chatHistory = [];
    this.uploadStatus = 'Knowledge base cleared.';
  }

  private setApiKey() {
    if (this.apiKeyInput.trim()) {
      localStorage.setItem('GEMINI_API_KEY', this.apiKeyInput.trim());
      this.showApiKeyInput = false;
      this.apiKeyInput = '';
      this.updateStatus('API key set! Initializing...');
      this.error = '';
      this.initClient();
    }
  }

  render() {
    return html`
      <div class="main-container">
        <div class="header">
          <h1>🎤 Voice RAG Assistant</h1>
          <p>Upload documents and ask questions with your voice using Google Gemini Live API</p>
        </div>

        ${this.showApiKeyInput ? html`
          <div class="api-key-setup">
            <h3>🔑 Set Your Gemini API Key</h3>
            <p>Get your API key from <a href="https://aistudio.google.com/app/apikey" target="_blank">Google AI Studio</a></p>
            <div class="api-key-input">
              <input 
                type="password" 
                placeholder="Enter your Gemini API key"
                .value=${this.apiKeyInput}
                @input=${(e: Event) => this.apiKeyInput = (e.target as HTMLInputElement).value}
                @keypress=${(e: KeyboardEvent) => e.key === 'Enter' && this.setApiKey()}
              />
              <button @click=${this.setApiKey}>Set API Key</button>
            </div>
          </div>
        ` : ''}

        ${this.error ? html`
          <div class="error-message">
            <strong>Error:</strong> ${this.error}
            ${!this.showApiKeyInput ? html`
              <button @click=${() => this.showApiKeyInput = true}>Set API Key</button>
            ` : ''}
          </div>
        ` : ''}

        ${this.status ? html`
          <div class="status-message">
            ${this.status}
          </div>
        ` : ''}

        <div class="content">
          <div class="sidebar">
            <div class="knowledge-base-info">
              <h3>📚 Knowledge Base</h3>
              <p>Documents: ${this.knowledgeBaseStats.totalDocuments}</p>
              <p>Sources: ${this.knowledgeBaseStats.sources.length}</p>
              ${this.knowledgeBaseStats.sources.length > 0 ? html`
                <p>Files: ${this.knowledgeBaseStats.sources.join(', ')}</p>
              ` : ''}
              ${this.knowledgeBaseStats.totalDocuments > 0 ? html`
                <button class="clear-button" @click=${this.clearKnowledgeBase}>
                  Clear Knowledge Base
                </button>
              ` : ''}
            </div>

            <div class="file-upload">
              <input 
                type="file" 
                id="fileInput" 
                multiple 
                accept=".txt,.pdf,.json,.csv,.md,.html"
                @change=${this.handleFileUpload}
                ?disabled=${this.isUploading}
              >
              <label for="fileInput">
                ${this.isUploading ? 'Processing...' : '📁 Upload Documents'}
              </label>
              ${this.uploadStatus ? html`
                <div class="upload-status">${this.uploadStatus}</div>
              ` : ''}
            </div>
          </div>

          <div class="chat-area">
            <div class="chat-messages">
              ${this.chatHistory.length === 0 ? html`
                <div class="empty-state">
                  <h3>👋 Welcome!</h3>
                  <p>Upload some documents to get started, then ask me questions using your voice.</p>
                  <p>I'll search through your knowledge base to find relevant answers.</p>
                </div>
              ` : this.chatHistory.map(message => html`
                <div class="message ${message.role === 'user' ? 'user-message' : 'assistant-message'}">
                  <div class="message-header">
                    <span>${message.role === 'user' ? '👤 You' : '🤖 Assistant'}</span>
                    <span>${new Date(message.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <div class="message-content">${message.content}</div>
                </div>
              `)}
            </div>

            <div class="controls">
              <button
                class="control-button"
                @click=${this.reset}
                ?disabled=${this.isRecording}
                title="Reset Session">
                <svg xmlns="http://www.w3.org/2000/svg" height="32px" viewBox="0 -960 960 960" width="32px" fill="#ffffff">
                  <path d="M480-160q-134 0-227-93t-93-227q0-134 93-227t227-93q69 0 132 28.5T720-690v-110h80v280H520v-80h168q-32-56-87.5-88T480-720q-100 0-170 70t-70 170q0 100 70 170t170 70q77 0 139-44t87-116h84q-28 106-114 173t-196 67Z" />
                </svg>
              </button>
              
              <button
                class="control-button ${this.isRecording ? 'recording' : ''}"
                @click=${this.isRecording ? this.stopRecording : this.startRecording}
                title=${this.isRecording ? 'Stop Recording' : 'Start Recording'}>
                ${this.isRecording ? html`
                  <svg viewBox="0 0 100 100" width="32px" height="32px" fill="#ffffff" xmlns="http://www.w3.org/2000/svg">
                    <rect x="0" y="0" width="100" height="100" rx="15" />
                  </svg>
                ` : html`
                  <svg viewBox="0 0 100 100" width="32px" height="32px" fill="#c80000" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="50" cy="50" r="50" />
                  </svg>
                `}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
} 