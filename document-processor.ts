/**
 * Document Processor for handling file uploads and text extraction
 */

import { Document } from './rag-service';

export class DocumentProcessor {
  /**
   * Process uploaded files and extract text content
   */
  async processFiles(files: FileList): Promise<Document[]> {
    const documents: Document[] = [];
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const doc = await this.processFile(file);
        documents.push(doc);
      } catch (error) {
        console.error(`Failed to process file ${file.name}:`, error);
      }
    }
    
    return documents;
  }

  /**
   * Process a single file
   */
  private async processFile(file: File): Promise<Document> {
    const content = await this.extractText(file);
    const chunks = this.chunkText(content);
    
    // Create a document for each chunk
    const documents: Document[] = [];
    
    for (let i = 0; i < chunks.length; i++) {
      const doc: Document = {
        id: `${file.name}_${i}_${Date.now()}`,
        content: chunks[i],
        metadata: {
          source: file.name,
          filename: file.name,
          timestamp: new Date().toISOString(),
          chunkIndex: i,
          totalChunks: chunks.length,
          fileSize: file.size,
          fileType: file.type
        }
      };
      documents.push(doc);
    }
    
    // For now, return the first chunk as a single document
    // In a more sophisticated implementation, you might want to return all chunks
    return documents[0];
  }

  /**
   * Extract text content from different file types
   */
  private async extractText(file: File): Promise<string> {
    const fileType = file.type.toLowerCase();
    
    if (fileType.includes('text') || fileType.includes('plain')) {
      return await this.readTextFile(file);
    } else if (fileType.includes('pdf')) {
      return await this.readPdfFile(file);
    } else if (fileType.includes('json')) {
      return await this.readJsonFile(file);
    } else {
      throw new Error(`Unsupported file type: ${fileType}`);
    }
  }

  /**
   * Read text file content
   */
  private async readTextFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        resolve(content);
      };
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  /**
   * Read PDF file content (simplified - in production use a proper PDF parser)
   */
  private async readPdfFile(file: File): Promise<string> {
    // For demo purposes, we'll just return a placeholder
    // In production, you would use a library like pdf-parse or pdf.js
    return `PDF content from ${file.name} - This is a placeholder. In a real implementation, you would extract actual text from the PDF.`;
  }

  /**
   * Read JSON file content
   */
  private async readJsonFile(file: File): Promise<string> {
    const content = await this.readTextFile(file);
    try {
      const json = JSON.parse(content);
      return JSON.stringify(json, null, 2);
    } catch (error) {
      throw new Error('Invalid JSON file');
    }
  }

  /**
   * Split text into chunks for better processing
   */
  private chunkText(text: string, maxChunkSize: number = 1000): string[] {
    const chunks: string[] = [];
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    let currentChunk = '';
    
    for (const sentence of sentences) {
      const trimmedSentence = sentence.trim();
      if (currentChunk.length + trimmedSentence.length > maxChunkSize) {
        if (currentChunk.length > 0) {
          chunks.push(currentChunk.trim());
          currentChunk = trimmedSentence;
        } else {
          // If a single sentence is too long, split it
          chunks.push(trimmedSentence.substring(0, maxChunkSize));
          currentChunk = trimmedSentence.substring(maxChunkSize);
        }
      } else {
        currentChunk += (currentChunk ? '. ' : '') + trimmedSentence;
      }
    }
    
    if (currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks;
  }

  /**
   * Validate file type
   */
  validateFile(file: File): boolean {
    const allowedTypes = [
      'text/plain',
      'text/csv',
      'application/json',
      'application/pdf',
      'text/markdown',
      'text/html'
    ];
    
    return allowedTypes.some(type => file.type.includes(type.split('/')[1]));
  }

  /**
   * Get file size in human readable format
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

export const documentProcessor = new DocumentProcessor(); 