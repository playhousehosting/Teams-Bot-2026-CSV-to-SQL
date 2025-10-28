import * as https from 'https';
import * as http from 'http';

/**
 * File upload handler for CSV attachments
 * Supports downloading and processing CSV files from Teams attachments
 */

export interface FileInfo {
  name: string;
  contentUrl: string;
  contentType: string;
  size?: number;
}

export interface DownloadedFile {
  name: string;
  content: string;
  size: number;
  encoding: string;
}

/**
 * Download file content from a URL
 */
export async function downloadFile(url: string, token?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    
    const options = {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    };
    
    client.get(url, options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        resolve(data);
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

/**
 * Process CSV file attachment from Teams message
 */
export async function processFileAttachment(fileInfo: FileInfo, token?: string): Promise<DownloadedFile> {
  try {
    const content = await downloadFile(fileInfo.contentUrl, token);
    
    return {
      name: fileInfo.name,
      content: content,
      size: content.length,
      encoding: detectEncoding(content)
    };
  } catch (error) {
    throw new Error(`Failed to download file ${fileInfo.name}: ${error}`);
  }
}

/**
 * Detect file encoding (basic detection)
 */
function detectEncoding(content: string): string {
  // Check for BOM
  if (content.charCodeAt(0) === 0xFEFF) {
    return 'UTF-16';
  }
  
  // Check for UTF-8 BOM
  if (content.substring(0, 3) === '\uFEFF') {
    return 'UTF-8 with BOM';
  }
  
  // Default assumption
  return 'UTF-8';
}

/**
 * Validate CSV file
 */
export function validateCSVFile(file: DownloadedFile): { valid: boolean; error?: string } {
  // Check file size (limit to 10MB for performance)
  const MAX_SIZE = 10 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    return {
      valid: false,
      error: `File size (${(file.size / 1024 / 1024).toFixed(2)}MB) exceeds maximum allowed size of 10MB`
    };
  }
  
  // Check if file appears to be CSV
  const firstLine = file.content.split('\n')[0];
  if (!firstLine || (!firstLine.includes(',') && !firstLine.includes('\t'))) {
    return {
      valid: false,
      error: 'File does not appear to be a valid CSV (no comma or tab delimiters found)'
    };
  }
  
  return { valid: true };
}

/**
 * Extract file info from Teams message attachments
 */
export function extractFileAttachments(activity: any): FileInfo[] {
  const attachments: FileInfo[] = [];
  
  if (activity.attachments && Array.isArray(activity.attachments)) {
    for (const attachment of activity.attachments) {
      // Check if it's a CSV file
      if (attachment.contentType === 'text/csv' || 
          attachment.name?.toLowerCase().endsWith('.csv') ||
          attachment.contentType === 'application/vnd.ms-excel') {
        
        attachments.push({
          name: attachment.name || 'unknown.csv',
          contentUrl: attachment.contentUrl,
          contentType: attachment.contentType,
          size: attachment.content?.size
        });
      }
    }
  }
  
  return attachments;
}

/**
 * Handle multiple file uploads
 */
export async function processMultipleFiles(
  files: FileInfo[], 
  token?: string
): Promise<DownloadedFile[]> {
  const results: DownloadedFile[] = [];
  
  for (const file of files) {
    try {
      const downloaded = await processFileAttachment(file, token);
      const validation = validateCSVFile(downloaded);
      
      if (!validation.valid) {
        console.warn(`Skipping invalid file ${file.name}: ${validation.error}`);
        continue;
      }
      
      results.push(downloaded);
    } catch (error) {
      console.error(`Error processing file ${file.name}:`, error);
    }
  }
  
  return results;
}
