/**
 * Agentic Tools for CSV to SQL Agent
 * These tools enable the agent to perform specific actions autonomously
 */

import { parseCSV, generateCreateTable, generateInserts, SQLGenerationOptions, ParsedCSV } from './csvParser';

export interface ToolResult {
  success: boolean;
  data?: any;
  error?: string;
  reasoning?: string;
}

/**
 * Tool: Analyze CSV data structure and quality
 */
export async function analyzeCSV(csvData: string): Promise<ToolResult> {
  try {
    const parsed = parseCSV(csvData);
    
    // Perform deep analysis
    const analysis = {
      rowCount: parsed.rows.length,
      columnCount: parsed.headers.length,
      columns: parsed.columnInfo.map(col => ({
        name: col.name,
        inferredType: col.type,
        nullable: col.nullable,
        maxLength: col.maxLength,
      })),
      dataQuality: {
        nullPercentages: calculateNullPercentages(parsed),
        duplicateRows: findDuplicateRows(parsed),
        potentialIssues: identifyDataIssues(parsed),
      },
      recommendations: generateRecommendations(parsed),
    };

    return {
      success: true,
      data: analysis,
      reasoning: `Analyzed ${analysis.rowCount} rows with ${analysis.columnCount} columns. ${
        analysis.dataQuality.potentialIssues.length > 0 
          ? `Found ${analysis.dataQuality.potentialIssues.length} potential data quality issues.`
          : 'Data quality looks good.'
      }`
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to analyze CSV',
      reasoning: 'CSV parsing or analysis failed. Check data format.',
    };
  }
}

/**
 * Tool: Generate CREATE TABLE statement with chain-of-thought
 */
export async function generateCreateTableTool(
  csvData: string,
  tableName: string,
  options: Partial<SQLGenerationOptions> = {}
): Promise<ToolResult> {
  try {
    const parsed = parseCSV(csvData);
    
    // Chain-of-thought reasoning
    const reasoning: string[] = [];
    reasoning.push(`Analyzing table structure for '${tableName}'...`);
    reasoning.push(`Detected ${parsed.columnInfo.length} columns: ${parsed.columnInfo.map(c => c.name).join(', ')}`);
    
    // Data type reasoning
    const typeChoices = parsed.columnInfo.map(col => {
      let reason = `${col.name}: ${col.type}`;
      if (col.type.includes('VARCHAR')) {
        reason += ` (max length: ${col.maxLength})`;
      }
      if (!col.nullable) {
        reason += ' [NOT NULL]';
      }
      return reason;
    });
    reasoning.push(`Data types chosen:\n  - ${typeChoices.join('\n  - ')}`);
    
    // Generate SQL
    const fullOptions: SQLGenerationOptions = {
      tableName,
      dialect: options.dialect || 'sqlserver',
      includePrimaryKey: options.includePrimaryKey !== false,
      schemaName: options.schemaName,
    };
    
    if (fullOptions.includePrimaryKey) {
      reasoning.push('Added auto-incrementing primary key for data integrity');
    }
    
    const sql = generateCreateTable(parsed, fullOptions);
    
    return {
      success: true,
      data: { sql, analysis: parsed.columnInfo },
      reasoning: reasoning.join('\n'),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate CREATE TABLE',
      reasoning: 'Could not generate table structure. Check CSV format.',
    };
  }
}

/**
 * Tool: Generate INSERT statements with optimization
 */
export async function generateInsertsTool(
  csvData: string,
  tableName: string,
  options: Partial<SQLGenerationOptions> = {}
): Promise<ToolResult> {
  try {
    const parsed = parseCSV(csvData);
    
    const reasoning: string[] = [];
    reasoning.push(`Generating INSERT statements for ${parsed.rows.length} rows...`);
    
    // Determine batch size
    const batchSize = options.batchSize || (parsed.rows.length > 100 ? 100 : 50);
    reasoning.push(`Using batch size of ${batchSize} for optimal performance`);
    
    const fullOptions: SQLGenerationOptions = {
      tableName,
      dialect: options.dialect || 'sqlserver',
      batchSize,
      schemaName: options.schemaName,
    };
    
    const sql = generateInserts(parsed, fullOptions);
    
    reasoning.push(`Generated ${Math.ceil(parsed.rows.length / batchSize)} batched INSERT statements`);
    
    return {
      success: true,
      data: { sql, rowCount: parsed.rows.length },
      reasoning: reasoning.join('\n'),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate INSERTs',
      reasoning: 'Could not generate INSERT statements.',
    };
  }
}

/**
 * Tool: Validate SQL and check for issues
 */
export async function validateSQL(sql: string): Promise<ToolResult> {
  const issues: string[] = [];
  const warnings: string[] = [];
  const reasoning: string[] = [];
  
  reasoning.push('Validating SQL for common issues...');
  
  // Check for common issues
  if (!sql.toUpperCase().includes('CREATE TABLE') && !sql.toUpperCase().includes('INSERT')) {
    issues.push('SQL does not contain CREATE TABLE or INSERT statements');
  }
  
  // Check for SQL injection vulnerabilities
  if (sql.includes('--') && !sql.match(/^--/m)) {
    warnings.push('SQL contains inline comments, ensure proper formatting');
  }
  
  // Check for proper quoting
  const unmatchedQuotes = (sql.match(/'/g) || []).length % 2;
  if (unmatchedQuotes !== 0) {
    issues.push('Unmatched single quotes detected');
  }
  
  // Check for data type best practices
  if (sql.includes('VARCHAR(MAX)') || sql.includes('NVARCHAR(MAX)')) {
    warnings.push('Consider using specific VARCHAR length instead of MAX for better performance');
  }
  
  // Check for indexes
  if (sql.toUpperCase().includes('CREATE TABLE') && !sql.toUpperCase().includes('PRIMARY KEY')) {
    warnings.push('No primary key defined - consider adding one for data integrity');
  }
  
  reasoning.push(`Found ${issues.length} issues and ${warnings.length} warnings`);
  
  return {
    success: issues.length === 0,
    data: { issues, warnings },
    reasoning: reasoning.join('\n') + 
      (issues.length > 0 ? `\nIssues:\n  - ${issues.join('\n  - ')}` : '') +
      (warnings.length > 0 ? `\nWarnings:\n  - ${warnings.join('\n  - ')}` : ''),
  };
}

/**
 * Tool: Optimize schema for performance
 */
export async function optimizeSchema(csvData: string, tableName: string): Promise<ToolResult> {
  try {
    const parsed = parseCSV(csvData);
    const recommendations: string[] = [];
    const reasoning: string[] = [];
    
    reasoning.push('Analyzing schema for optimization opportunities...');
    
    // Check for index candidates
    const indexCandidates = parsed.columnInfo.filter((col, idx) => {
      const values = parsed.rows.map(row => row[idx]);
      const uniqueValues = new Set(values);
      // High cardinality columns are good index candidates
      return uniqueValues.size > values.length * 0.7;
    });
    
    if (indexCandidates.length > 0) {
      recommendations.push(`Add indexes on: ${indexCandidates.map(c => c.name).join(', ')}`);
      reasoning.push(`Identified ${indexCandidates.length} columns with high cardinality suitable for indexing`);
    }
    
    // Check for potential foreign keys
    const potentialFKs = parsed.columnInfo.filter(col => 
      col.name.toLowerCase().includes('id') && 
      col.name.toLowerCase() !== 'id' &&
      col.type.includes('INT')
    );
    
    if (potentialFKs.length > 0) {
      recommendations.push(`Consider foreign key constraints for: ${potentialFKs.map(c => c.name).join(', ')}`);
      reasoning.push('Found potential foreign key columns based on naming convention');
    }
    
    // Check for missing constraints
    const nullableColumns = parsed.columnInfo.filter(c => c.nullable);
    if (nullableColumns.length > parsed.columnInfo.length * 0.5) {
      recommendations.push('Many nullable columns detected - review which should be NOT NULL');
    }
    
    // Performance recommendations
    if (parsed.rows.length > 10000) {
      recommendations.push('Consider partitioning for large dataset (>10K rows)');
      reasoning.push('Large dataset detected - partitioning may improve query performance');
    }
    
    // Storage recommendations
    const largeTextColumns = parsed.columnInfo.filter(c => 
      c.type.includes('MAX') || (c.maxLength && c.maxLength > 1000)
    );
    if (largeTextColumns.length > 0) {
      recommendations.push(`Large text columns detected: ${largeTextColumns.map(c => c.name).join(', ')} - consider compression`);
    }
    
    return {
      success: true,
      data: { recommendations, indexCandidates, potentialFKs },
      reasoning: reasoning.join('\n') + 
        (recommendations.length > 0 ? `\n\nRecommendations:\n  - ${recommendations.join('\n  - ')}` : ''),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to optimize schema',
      reasoning: 'Could not perform schema optimization',
    };
  }
}

// Helper functions

function calculateNullPercentages(parsed: ParsedCSV): Record<string, number> {
  const percentages: Record<string, number> = {};
  
  parsed.columnInfo.forEach((col, colIdx) => {
    const nullCount = parsed.rows.filter(row => !row[colIdx] || row[colIdx].trim() === '').length;
    percentages[col.name] = parsed.rows.length > 0 ? (nullCount / parsed.rows.length) * 100 : 0;
  });
  
  return percentages;
}

function findDuplicateRows(parsed: ParsedCSV): number {
  const seen = new Set<string>();
  let duplicates = 0;
  
  parsed.rows.forEach(row => {
    const key = row.join('|');
    if (seen.has(key)) {
      duplicates++;
    } else {
      seen.add(key);
    }
  });
  
  return duplicates;
}

function identifyDataIssues(parsed: ParsedCSV): string[] {
  const issues: string[] = [];
  
  // Check for empty columns
  parsed.columnInfo.forEach((col, idx) => {
    const values = parsed.rows.map(row => row[idx]);
    const emptyCount = values.filter(v => !v || v.trim() === '').length;
    if (emptyCount === values.length) {
      issues.push(`Column '${col.name}' is completely empty`);
    } else if (emptyCount > values.length * 0.8) {
      issues.push(`Column '${col.name}' is mostly empty (${Math.round((emptyCount/values.length)*100)}%)`);
    }
  });
  
  // Check for inconsistent data types
  parsed.columnInfo.forEach((col, idx) => {
    if (col.type.includes('VARCHAR')) {
      const values = parsed.rows.map(row => row[idx]).filter(v => v && v.trim());
      const lengthVariance = Math.max(...values.map(v => v.length)) - Math.min(...values.map(v => v.length));
      if (lengthVariance > 100) {
        issues.push(`Column '${col.name}' has high length variance - consider reviewing data`);
      }
    }
  });
  
  return issues;
}

function generateRecommendations(parsed: ParsedCSV): string[] {
  const recommendations: string[] = [];
  
  // Primary key recommendation
  const potentialPKs = parsed.columnInfo.filter((col, idx) => {
    const values = parsed.rows.map(row => row[idx]);
    const uniqueValues = new Set(values);
    return uniqueValues.size === values.length && col.type.includes('INT');
  });
  
  if (potentialPKs.length > 0) {
    recommendations.push(`Consider using '${potentialPKs[0].name}' as primary key (unique integer values)`);
  }
  
  // Data type recommendations
  parsed.columnInfo.forEach(col => {
    if (col.type === 'NVARCHAR(MAX)') {
      recommendations.push(`Consider specific length for '${col.name}' instead of MAX`);
    }
  });
  
  return recommendations;
}
