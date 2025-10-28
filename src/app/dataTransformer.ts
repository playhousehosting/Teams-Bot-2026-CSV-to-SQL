/**
 * Data transformation engine for CSV data cleanup and formatting
 */

export interface TransformationOptions {
  trimWhitespace?: boolean;
  convertCase?: 'upper' | 'lower' | 'title' | 'none';
  handleNulls?: 'keep' | 'remove' | 'replace';
  nullReplacement?: string;
  formatDates?: boolean;
  targetDateFormat?: string;
  removeSpecialChars?: boolean;
  removeDuplicates?: boolean;
  normalizeNumbers?: boolean;
  customTransformations?: ColumnTransformation[];
}

export interface ColumnTransformation {
  column: string;
  operation: 'trim' | 'upper' | 'lower' | 'replace' | 'format' | 'extract' | 'custom';
  params?: any;
  customFunction?: (value: any) => any;
}

export interface TransformationResult {
  success: boolean;
  originalRows: number;
  transformedRows: number;
  changes: TransformationChange[];
  transformedData: any[];
  summary: string;
}

export interface TransformationChange {
  type: string;
  count: number;
  description: string;
}

/**
 * Apply transformations to CSV data
 */
export function applyTransformations(
  data: any[],
  options: TransformationOptions
): TransformationResult {
  let transformedData = [...data];
  const changes: TransformationChange[] = [];
  const originalRows = data.length;
  
  // 1. Trim whitespace
  if (options.trimWhitespace) {
    const result = trimWhitespace(transformedData);
    transformedData = result.data;
    if (result.changeCount > 0) {
      changes.push({
        type: 'trim',
        count: result.changeCount,
        description: `Trimmed whitespace from ${result.changeCount} values`
      });
    }
  }
  
  // 2. Convert case
  if (options.convertCase && options.convertCase !== 'none') {
    const result = convertCase(transformedData, options.convertCase);
    transformedData = result.data;
    if (result.changeCount > 0) {
      changes.push({
        type: 'case',
        count: result.changeCount,
        description: `Converted ${result.changeCount} values to ${options.convertCase}case`
      });
    }
  }
  
  // 3. Handle nulls
  if (options.handleNulls && options.handleNulls !== 'keep') {
    const result = handleNulls(transformedData, options.handleNulls, options.nullReplacement);
    transformedData = result.data;
    if (result.changeCount > 0) {
      changes.push({
        type: 'nulls',
        count: result.changeCount,
        description: `Handled ${result.changeCount} null values (${options.handleNulls})`
      });
    }
  }
  
  // 4. Format dates
  if (options.formatDates) {
    const result = formatDates(transformedData, options.targetDateFormat);
    transformedData = result.data;
    if (result.changeCount > 0) {
      changes.push({
        type: 'dates',
        count: result.changeCount,
        description: `Formatted ${result.changeCount} date values`
      });
    }
  }
  
  // 5. Remove special characters
  if (options.removeSpecialChars) {
    const result = removeSpecialChars(transformedData);
    transformedData = result.data;
    if (result.changeCount > 0) {
      changes.push({
        type: 'special_chars',
        count: result.changeCount,
        description: `Removed special characters from ${result.changeCount} values`
      });
    }
  }
  
  // 6. Normalize numbers
  if (options.normalizeNumbers) {
    const result = normalizeNumbers(transformedData);
    transformedData = result.data;
    if (result.changeCount > 0) {
      changes.push({
        type: 'numbers',
        count: result.changeCount,
        description: `Normalized ${result.changeCount} numeric values`
      });
    }
  }
  
  // 7. Remove duplicates
  if (options.removeDuplicates) {
    const result = removeDuplicates(transformedData);
    transformedData = result.data;
    if (result.removedCount > 0) {
      changes.push({
        type: 'duplicates',
        count: result.removedCount,
        description: `Removed ${result.removedCount} duplicate rows`
      });
    }
  }
  
  // 8. Custom transformations
  if (options.customTransformations) {
    for (const transform of options.customTransformations) {
      const result = applyColumnTransformation(transformedData, transform);
      transformedData = result.data;
      if (result.changeCount > 0) {
        changes.push({
          type: 'custom',
          count: result.changeCount,
          description: `Applied ${transform.operation} to column ${transform.column}`
        });
      }
    }
  }
  
  const summary = generateTransformationSummary(originalRows, transformedData.length, changes);
  
  return {
    success: true,
    originalRows,
    transformedRows: transformedData.length,
    changes,
    transformedData,
    summary
  };
}

/**
 * Trim whitespace from all string values
 */
function trimWhitespace(data: any[]): { data: any[]; changeCount: number } {
  let changeCount = 0;
  
  const transformed = data.map(row => {
    const newRow: any = {};
    for (const [key, value] of Object.entries(row)) {
      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (trimmed !== value) {
          changeCount++;
        }
        newRow[key] = trimmed;
      } else {
        newRow[key] = value;
      }
    }
    return newRow;
  });
  
  return { data: transformed, changeCount };
}

/**
 * Convert case of all string values
 */
function convertCase(data: any[], caseType: 'upper' | 'lower' | 'title'): { data: any[]; changeCount: number } {
  let changeCount = 0;
  
  const transformed = data.map(row => {
    const newRow: any = {};
    for (const [key, value] of Object.entries(row)) {
      if (typeof value === 'string') {
        let converted = value;
        if (caseType === 'upper') {
          converted = value.toUpperCase();
        } else if (caseType === 'lower') {
          converted = value.toLowerCase();
        } else if (caseType === 'title') {
          converted = value.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
        }
        
        if (converted !== value) {
          changeCount++;
        }
        newRow[key] = converted;
      } else {
        newRow[key] = value;
      }
    }
    return newRow;
  });
  
  return { data: transformed, changeCount };
}

/**
 * Handle null values
 */
function handleNulls(data: any[], strategy: 'remove' | 'replace', replacement?: string): { data: any[]; changeCount: number } {
  let changeCount = 0;
  
  if (strategy === 'remove') {
    // Remove rows with any null values
    const filtered = data.filter(row => {
      const hasNull = Object.values(row).some(v => v === null || v === undefined || v === '');
      if (hasNull) changeCount++;
      return !hasNull;
    });
    return { data: filtered, changeCount };
  } else {
    // Replace nulls with specified value
    const transformed = data.map(row => {
      const newRow: any = {};
      for (const [key, value] of Object.entries(row)) {
        if (value === null || value === undefined || value === '') {
          newRow[key] = replacement || 'NULL';
          changeCount++;
        } else {
          newRow[key] = value;
        }
      }
      return newRow;
    });
    return { data: transformed, changeCount };
  }
}

/**
 * Format date values
 */
function formatDates(data: any[], targetFormat?: string): { data: any[]; changeCount: number } {
  let changeCount = 0;
  const datePattern = /^\d{1,4}[-\/]\d{1,2}[-\/]\d{1,4}|\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}$/;
  
  const transformed = data.map(row => {
    const newRow: any = {};
    for (const [key, value] of Object.entries(row)) {
      if (typeof value === 'string' && datePattern.test(value)) {
        try {
          const date = new Date(value);
          if (!isNaN(date.getTime())) {
            // Default to ISO format YYYY-MM-DD
            const formatted = targetFormat === 'iso' || !targetFormat
              ? date.toISOString().split('T')[0]
              : date.toLocaleDateString();
            
            if (formatted !== value) {
              changeCount++;
            }
            newRow[key] = formatted;
          } else {
            newRow[key] = value;
          }
        } catch {
          newRow[key] = value;
        }
      } else {
        newRow[key] = value;
      }
    }
    return newRow;
  });
  
  return { data: transformed, changeCount };
}

/**
 * Remove special characters
 */
function removeSpecialChars(data: any[]): { data: any[]; changeCount: number } {
  let changeCount = 0;
  // Keep alphanumeric, spaces, and common punctuation
  const pattern = /[^a-zA-Z0-9\s.,!?@-]/g;
  
  const transformed = data.map(row => {
    const newRow: any = {};
    for (const [key, value] of Object.entries(row)) {
      if (typeof value === 'string') {
        const cleaned = value.replace(pattern, '');
        if (cleaned !== value) {
          changeCount++;
        }
        newRow[key] = cleaned;
      } else {
        newRow[key] = value;
      }
    }
    return newRow;
  });
  
  return { data: transformed, changeCount };
}

/**
 * Normalize numbers (remove commas, currency symbols, etc.)
 */
function normalizeNumbers(data: any[]): { data: any[]; changeCount: number } {
  let changeCount = 0;
  
  const transformed = data.map(row => {
    const newRow: any = {};
    for (const [key, value] of Object.entries(row)) {
      if (typeof value === 'string') {
        // Check if it looks like a number with formatting
        const cleaned = value.replace(/[$,€£¥\s]/g, '');
        const num = parseFloat(cleaned);
        
        if (!isNaN(num) && cleaned !== value && /[\d.]/.test(value)) {
          newRow[key] = num;
          changeCount++;
        } else {
          newRow[key] = value;
        }
      } else {
        newRow[key] = value;
      }
    }
    return newRow;
  });
  
  return { data: transformed, changeCount };
}

/**
 * Remove duplicate rows
 */
function removeDuplicates(data: any[]): { data: any[]; removedCount: number } {
  const seen = new Set<string>();
  const unique: any[] = [];
  let removedCount = 0;
  
  for (const row of data) {
    const key = JSON.stringify(row);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(row);
    } else {
      removedCount++;
    }
  }
  
  return { data: unique, removedCount };
}

/**
 * Apply column-specific transformation
 */
function applyColumnTransformation(data: any[], transform: ColumnTransformation): { data: any[]; changeCount: number } {
  let changeCount = 0;
  
  const transformed = data.map(row => {
    const newRow = { ...row };
    const value = row[transform.column];
    
    if (value !== undefined && value !== null) {
      let newValue = value;
      
      switch (transform.operation) {
        case 'trim':
          if (typeof value === 'string') {
            newValue = value.trim();
          }
          break;
        case 'upper':
          if (typeof value === 'string') {
            newValue = value.toUpperCase();
          }
          break;
        case 'lower':
          if (typeof value === 'string') {
            newValue = value.toLowerCase();
          }
          break;
        case 'replace':
          if (typeof value === 'string' && transform.params) {
            newValue = value.replace(new RegExp(transform.params.pattern, 'g'), transform.params.replacement);
          }
          break;
        case 'custom':
          if (transform.customFunction) {
            newValue = transform.customFunction(value);
          }
          break;
      }
      
      if (newValue !== value) {
        changeCount++;
        newRow[transform.column] = newValue;
      }
    }
    
    return newRow;
  });
  
  return { data: transformed, changeCount };
}

/**
 * Generate transformation summary
 */
function generateTransformationSummary(originalRows: number, finalRows: number, changes: TransformationChange[]): string {
  let summary = '🔄 DATA TRANSFORMATION SUMMARY\n';
  summary += '='.repeat(50) + '\n\n';
  summary += `Original rows: ${originalRows}\n`;
  summary += `Final rows: ${finalRows}\n`;
  summary += `Rows removed: ${originalRows - finalRows}\n\n`;
  
  if (changes.length > 0) {
    summary += 'Transformations applied:\n';
    for (const change of changes) {
      summary += `  • ${change.description}\n`;
    }
  } else {
    summary += 'No transformations applied\n';
  }
  
  return summary;
}

/**
 * Get recommended transformations based on data analysis
 */
export function getRecommendedTransformations(data: any[]): TransformationOptions {
  const recommendations: TransformationOptions = {};
  
  // Check for whitespace
  let hasWhitespace = false;
  let hasInconsistentCase = false;
  let hasSpecialChars = false;
  let hasDuplicates = false;
  
  for (const row of data) {
    for (const value of Object.values(row)) {
      if (typeof value === 'string') {
        if (value !== value.trim()) {
          hasWhitespace = true;
        }
        if (/[^a-zA-Z0-9\s.,!?@-]/.test(value)) {
          hasSpecialChars = true;
        }
      }
    }
  }
  
  // Check for duplicates
  const rowStrings = data.map(row => JSON.stringify(row));
  hasDuplicates = new Set(rowStrings).size < rowStrings.length;
  
  if (hasWhitespace) {
    recommendations.trimWhitespace = true;
  }
  
  if (hasDuplicates) {
    recommendations.removeDuplicates = true;
  }
  
  if (hasSpecialChars) {
    // Don't auto-recommend this as it might remove needed data
    // recommendations.removeSpecialChars = true;
  }
  
  return recommendations;
}
