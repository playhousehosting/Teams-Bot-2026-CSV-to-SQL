/**
 * Error recovery and suggestion engine
 * Provides actionable fixes for common SQL errors
 */

export interface ErrorAnalysis {
  errorType: string;
  severity: 'critical' | 'error' | 'warning';
  originalError: string;
  suggestedFix: string;
  codeSnippet?: string;
  preventionTips: string[];
}

/**
 * Analyze SQL error and provide recovery suggestions
 */
export function analyzeError(error: string, sqlStatement?: string): ErrorAnalysis {
  const errorLower = error.toLowerCase();
  
  // Encoding and character issues
  if (errorLower.includes('invalid character') || errorLower.includes('encoding')) {
    return {
      errorType: 'Character Encoding Issue',
      severity: 'error',
      originalError: error,
      suggestedFix: 'Convert file to UTF-8 encoding and remove special characters:\n' +
        '1. Save CSV as UTF-8 (without BOM)\n' +
        '2. Replace special quotes with standard quotes\n' +
        '3. Remove BOM characters (\\uFEFF)\n' +
        '4. Use transformation: removeSpecialChars option',
      codeSnippet: sqlStatement ? cleanSpecialChars(sqlStatement) : undefined,
      preventionTips: [
        'Always save CSVs in UTF-8 encoding',
        'Use data transformation options to clean special characters',
        'Test with a small sample first'
      ]
    };
  }
  
  // Reserved keyword conflicts
  if (errorLower.includes('syntax error') && (
    errorLower.includes('reserved') || 
    errorLower.includes('keyword')
  )) {
    const keywords = extractPossibleKeywords(error, sqlStatement);
    return {
      errorType: 'Reserved Keyword Conflict',
      severity: 'error',
      originalError: error,
      suggestedFix: `Column name conflicts with SQL reserved keyword.\n` +
        `Wrap column names in brackets/quotes:\n` +
        `${keywords.map(k => `  - "${k}" instead of ${k}`).join('\n')}`,
      codeSnippet: sqlStatement ? escapeReservedKeywords(sqlStatement) : undefined,
      preventionTips: [
        'Avoid using SQL reserved words as column names (SELECT, FROM, WHERE, etc.)',
        'Use descriptive, non-conflicting column names',
        'Always quote column names in generated SQL'
      ]
    };
  }
  
  // Data type mismatches
  if (errorLower.includes('data type') || 
      errorLower.includes('conversion failed') ||
      errorLower.includes('invalid input syntax')) {
    return {
      errorType: 'Data Type Mismatch',
      severity: 'error',
      originalError: error,
      suggestedFix: 'Data doesn\'t match the inferred column type:\n' +
        '1. Check for mixed data types in the same column\n' +
        '2. Use TEXT/VARCHAR for mixed content\n' +
        '3. Clean data before import:\n' +
        '   - Remove currency symbols from numbers\n' +
        '   - Standardize date formats\n' +
        '   - Handle NULL/empty values consistently',
      codeSnippet: 'Example fix:\n' +
        '-- Change INT to VARCHAR if column has mixed data\n' +
        'ALTER TABLE YourTable ALTER COLUMN YourColumn VARCHAR(255);',
      preventionTips: [
        'Review data preview before generating SQL',
        'Use data transformation to normalize types',
        'Set explicit data types instead of relying on inference'
      ]
    };
  }
  
  // Primary key violations
  if (errorLower.includes('primary key') || 
      errorLower.includes('unique constraint') ||
      errorLower.includes('duplicate')) {
    return {
      errorType: 'Duplicate Key Violation',
      severity: 'error',
      originalError: error,
      suggestedFix: 'Duplicate values found in primary key or unique column:\n' +
        '1. Remove duplicate rows from CSV\n' +
        '2. Use transformation: removeDuplicates option\n' +
        '3. Add auto-incrementing ID column instead\n' +
        '4. Check for case-sensitive duplicates',
      codeSnippet: '-- Option 1: Drop PK constraint\n' +
        'ALTER TABLE YourTable DROP CONSTRAINT PK_YourTable;\n\n' +
        '-- Option 2: Find duplicates first\n' +
        'SELECT Column, COUNT(*) as Count\n' +
        'FROM YourTable\n' +
        'GROUP BY Column\n' +
        'HAVING COUNT(*) > 1;',
      preventionTips: [
        'Use data preview to check for duplicates',
        'Run duplicate detection before import',
        'Consider if data truly needs a primary key'
      ]
    };
  }
  
  // Foreign key violations
  if (errorLower.includes('foreign key') || errorLower.includes('reference constraint')) {
    return {
      errorType: 'Foreign Key Violation',
      severity: 'error',
      originalError: error,
      suggestedFix: 'Referenced table/value doesn\'t exist:\n' +
        '1. Import tables in correct order (parent tables first)\n' +
        '2. Check that referenced values exist in parent table\n' +
        '3. Temporarily disable FK checks during import:\n' +
        '   SQL Server: ALTER TABLE NoCheck CONSTRAINT ALL\n' +
        '   MySQL: SET foreign_key_checks = 0;\n' +
        '4. Fix orphaned records in source data',
      codeSnippet: '-- SQL Server: Disable FK checks\n' +
        'ALTER TABLE YourTable NOCHECK CONSTRAINT ALL;\n' +
        '-- Insert data\n' +
        'INSERT INTO YourTable...\n' +
        '-- Re-enable FK checks\n' +
        'ALTER TABLE YourTable CHECK CONSTRAINT ALL;',
      preventionTips: [
        'Use batch processing to detect and handle relationships',
        'Import related tables together in correct order',
        'Validate referential integrity before import'
      ]
    };
  }
  
  // String truncation
  if (errorLower.includes('truncate') || 
      errorLower.includes('string or binary') ||
      errorLower.includes('too long')) {
    return {
      errorType: 'String Length Exceeded',
      severity: 'warning',
      originalError: error,
      suggestedFix: 'Data exceeds column length limit:\n' +
        '1. Increase column size in CREATE TABLE\n' +
        '2. Use NVARCHAR(MAX) / TEXT for long content\n' +
        '3. Truncate data with transformation\n' +
        '4. Split data into multiple columns',
      codeSnippet: '-- Increase column size\n' +
        'ALTER TABLE YourTable\n' +
        'ALTER COLUMN YourColumn NVARCHAR(500); -- or MAX',
      preventionTips: [
        'Review data preview for max lengths',
        'Set appropriate column sizes based on data',
        'Use TEXT types for variable-length content'
      ]
    };
  }
  
  // Permission errors
  if (errorLower.includes('permission') || 
      errorLower.includes('denied') ||
      errorLower.includes('access')) {
    return {
      errorType: 'Permission Denied',
      severity: 'critical',
      originalError: error,
      suggestedFix: 'Insufficient database permissions:\n' +
        '1. Verify user has CREATE TABLE rights\n' +
        '2. Check database-level permissions\n' +
        '3. Request DBA to grant necessary permissions:\n' +
        '   - CREATE TABLE\n' +
        '   - INSERT\n' +
        '   - ALTER (for FKs and constraints)\n' +
        '4. Use a different database schema where you have access',
      preventionTips: [
        'Test connection before attempting import',
        'Use dry-run mode first',
        'Work with DBA to set up proper permissions'
      ]
    };
  }
  
  // Connection/timeout issues
  if (errorLower.includes('timeout') || 
      errorLower.includes('connection') ||
      errorLower.includes('network')) {
    return {
      errorType: 'Connection/Timeout Issue',
      severity: 'critical',
      originalError: error,
      suggestedFix: 'Database connection or timeout problem:\n' +
        '1. Check network connectivity to database server\n' +
        '2. Verify connection credentials\n' +
        '3. Increase timeout settings\n' +
        '4. Process in smaller batches\n' +
        '5. Check if database server is under load',
      preventionTips: [
        'Test connection before executing',
        'Use smaller batch sizes for large imports',
        'Consider off-peak hours for large imports'
      ]
    };
  }
  
  // Default fallback
  return {
    errorType: 'General SQL Error',
    severity: 'error',
    originalError: error,
    suggestedFix: 'General SQL error occurred:\n' +
      '1. Check SQL syntax is valid for your database\n' +
      '2. Review the specific error message for clues\n' +
      '3. Test with a smaller sample first\n' +
      '4. Verify database connection and permissions\n' +
      '5. Try dry-run mode to validate without execution',
    preventionTips: [
      'Use preview mode to catch issues early',
      'Test with small samples first',
      'Enable detailed error logging'
    ]
  };
}

/**
 * Clean special characters from SQL
 */
function cleanSpecialChars(sql: string): string {
  return sql
    .replace(/[\u2018\u2019]/g, "'")  // Smart single quotes
    .replace(/[\u201C\u201D]/g, '"')  // Smart double quotes
    .replace(/[\u2013\u2014]/g, '-')  // En/em dashes
    .replace(/\uFEFF/g, '')           // BOM
    .replace(/[^\x00-\x7F]/g, '');    // Non-ASCII
}

/**
 * Extract possible reserved keywords from error
 */
function extractPossibleKeywords(error: string, sql?: string): string[] {
  const keywords = [
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP',
    'ALTER', 'TABLE', 'INDEX', 'VIEW', 'USER', 'GROUP', 'ORDER', 'BY',
    'JOIN', 'INNER', 'OUTER', 'LEFT', 'RIGHT', 'ON', 'AS', 'IN', 'EXISTS',
    'BETWEEN', 'LIKE', 'AND', 'OR', 'NOT', 'NULL', 'IS', 'VALUES'
  ];
  
  const found: string[] = [];
  
  if (sql) {
    for (const keyword of keywords) {
      // Check if keyword appears as column name (not in SQL context)
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      if (regex.test(sql)) {
        found.push(keyword);
      }
    }
  }
  
  return found.slice(0, 3); // Top 3
}

/**
 * Escape reserved keywords with brackets/quotes
 */
function escapeReservedKeywords(sql: string): string {
  const keywords = [
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP',
    'ALTER', 'TABLE', 'INDEX', 'VIEW', 'USER', 'GROUP', 'ORDER', 'BY'
  ];
  
  let escaped = sql;
  
  for (const keyword of keywords) {
    // Replace unquoted instances with quoted version
    const regex = new RegExp(`\\b${keyword}\\b(?!["])`, 'gi');
    escaped = escaped.replace(regex, `"${keyword}"`);
  }
  
  return escaped;
}

/**
 * Generate comprehensive error report
 */
export function generateErrorReport(errors: Array<{ error: string; statement?: string }>): string {
  if (errors.length === 0) return '';
  
  let report = '🚨 ERROR RECOVERY GUIDE\n';
  report += '='.repeat(70) + '\n\n';
  
  for (let i = 0; i < errors.length; i++) {
    const analysis = analyzeError(errors[i].error, errors[i].statement);
    
    report += `ERROR ${i + 1}: ${analysis.errorType}\n`;
    report += `Severity: ${analysis.severity.toUpperCase()}\n`;
    report += `${'─'.repeat(70)}\n\n`;
    
    report += `📋 Original Error:\n${analysis.originalError}\n\n`;
    
    report += `💡 Suggested Fix:\n${analysis.suggestedFix}\n\n`;
    
    if (analysis.codeSnippet) {
      report += `📝 Code Example:\n${analysis.codeSnippet}\n\n`;
    }
    
    report += `🛡️  Prevention Tips:\n`;
    analysis.preventionTips.forEach(tip => {
      report += `   • ${tip}\n`;
    });
    
    report += `\n${'='.repeat(70)}\n\n`;
  }
  
  return report;
}

/**
 * Get quick fix suggestions for common issues
 */
export function getQuickFixes(errorType: string): string[] {
  const fixes: { [key: string]: string[] } = {
    'encoding': [
      'Save CSV as UTF-8 without BOM',
      'Use removeSpecialChars transformation',
      'Replace smart quotes with standard quotes'
    ],
    'reserved': [
      'Quote column names with brackets []',
      'Rename columns to avoid SQL keywords',
      'Use column aliases in queries'
    ],
    'datatype': [
      'Change column type to VARCHAR/TEXT',
      'Clean data before import',
      'Use data transformation options'
    ],
    'duplicate': [
      'Enable removeDuplicates option',
      'Add auto-increment ID column',
      'Identify and fix source duplicates'
    ],
    'fk': [
      'Import parent tables first',
      'Temporarily disable FK constraints',
      'Fix orphaned records in source'
    ],
    'length': [
      'Increase column VARCHAR size',
      'Use TEXT/MAX type',
      'Truncate long values'
    ]
  };
  
  const errorLower = errorType.toLowerCase();
  
  for (const [key, suggestions] of Object.entries(fixes)) {
    if (errorLower.includes(key)) {
      return suggestions;
    }
  }
  
  return [
    'Review SQL syntax for errors',
    'Test with smaller sample',
    'Check database permissions',
    'Use dry-run mode first'
  ];
}
