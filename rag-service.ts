/**
 * RAG Service for document ingestion and retrieval
 */

export interface Document {
  id: string;
  content: string;
  metadata: {
    source: string;
    filename: string;
    timestamp: string;
    [key: string]: any;
  };
}

export interface SearchResult {
  id: string;
  content: string;
  metadata: any;
  score: number;
}

export class RAGService {
  private documents: Document[] = [];
  private embeddings: Map<string, number[]> = new Map();
  private isInitialized = false;

  constructor() {
    this.loadFromLocalStorage();
  }

  /**
   * Add documents to the knowledge base
   */
  async addDocuments(docs: Document[]): Promise<void> {
    console.log('📚 Adding documents to knowledge base:', docs.length);
    
    for (const doc of docs) {
      // Generate embeddings for the document
      const embedding = await this.generateEmbedding(doc.content);
      this.embeddings.set(doc.id, embedding);
      this.documents.push(doc);
    }

    this.saveToLocalStorage();
    console.log('✅ Documents added successfully');
  }

  /**
   * Search for relevant documents
   */
  async search(query: string, topK: number = 5): Promise<SearchResult[]> {
    if (this.documents.length === 0) {
      return [];
    }

    console.log('🔍 Searching for:', query);
    
    // Generate embedding for the query
    const queryEmbedding = await this.generateEmbedding(query);
    
    // Calculate similarities
    const similarities: Array<{doc: Document, score: number}> = [];
    
    for (const doc of this.documents) {
      const docEmbedding = this.embeddings.get(doc.id);
      if (docEmbedding) {
        const score = this.cosineSimilarity(queryEmbedding, docEmbedding);
        similarities.push({ doc, score });
      }
    }

    // Sort by similarity score and return top K results
    similarities.sort((a, b) => b.score - a.score);
    
    const results = similarities.slice(0, topK).map(item => ({
      id: item.doc.id,
      content: item.doc.content,
      metadata: item.doc.metadata,
      score: item.score
    }));

    console.log('📋 Search results:', results.length);
    return results;
  }

  /**
   * Get all documents in the knowledge base
   */
  getDocuments(): Document[] {
    return [...this.documents];
  }

  /**
   * Get knowledge base statistics
   */
  getStats() {
    return {
      totalDocuments: this.documents.length,
      totalEmbeddings: this.embeddings.size,
      sources: [...new Set(this.documents.map(d => d.metadata.source))]
    };
  }

  /**
   * Clear the knowledge base
   */
  clear(): void {
    this.documents = [];
    this.embeddings.clear();
    this.saveToLocalStorage();
    console.log('🗑️ Knowledge base cleared');
  }

  /**
   * Generate embeddings using a simple hash-based approach
   * In a real implementation, you would use a proper embedding model
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    // Simple hash-based embedding for demo purposes
    // In production, use a proper embedding model like OpenAI's text-embedding-ada-002
    const hash = this.simpleHash(text);
    const embedding = new Array(384).fill(0);
    
    for (let i = 0; i < Math.min(text.length, 384); i++) {
      embedding[i] = (text.charCodeAt(i) + hash) % 2 - 1; // Normalize to [-1, 1]
    }
    
    return embedding;
  }

  /**
   * Simple hash function
   */
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Save data to localStorage
   */
  private saveToLocalStorage(): void {
    try {
      const data = {
        documents: this.documents,
        embeddings: Array.from(this.embeddings.entries())
      };
      localStorage.setItem('voice-rag-knowledge-base', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save to localStorage:', error);
    }
  }

  /**
   * Load data from localStorage
   */
  private loadFromLocalStorage(): void {
    try {
      const data = localStorage.getItem('voice-rag-knowledge-base');
      if (data) {
        const parsed = JSON.parse(data);
        this.documents = parsed.documents || [];
        this.embeddings = new Map(parsed.embeddings || []);
        console.log('📚 Loaded knowledge base from localStorage:', this.documents.length, 'documents');
      }
    } catch (error) {
      console.error('Failed to load from localStorage:', error);
    }
  }
}

// Create a singleton instance
export const ragService = new RAGService(); 